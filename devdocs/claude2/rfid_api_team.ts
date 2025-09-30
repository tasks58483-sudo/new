import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { members, labSessions, deviceLogs, systemHealth, devices, deviceStates } from '@/db/schema';
import { eq, isNull, and, desc } from 'drizzle-orm';
import { z } from 'zod';
import crypto from 'crypto';
import { publishMQTT } from '@/lib/mqtt';

// Rate limiting store (use Redis in production)
const scanAttempts = new Map<string, number[]>();
const MAX_SCANS_PER_MINUTE = 10;

// Hash RFID UID
function hashRFID(uid: string): string {
  return crypto.createHash('sha256').update(uid).digest('hex');
}

// Validation schema
const scanSchema = z.object({
  rfidUid: z.string().min(8).max(32).regex(/^[A-F0-9]+$/i),
  deviceId: z.string().min(1).max(50),
  timestamp: z.number().optional(),
});

export async function POST(req: NextRequest) {
  try {
    // 1. Parse and validate input
    const body = await req.json();
    const validation = scanSchema.safeParse(body);
    
    if (!validation.success) {
      return NextResponse.json({ 
        allowed: false, 
        message: 'Invalid request format',
        errors: validation.error.errors,
      }, { status: 400 });
    }

    const { rfidUid, deviceId } = validation.data;
    const hashedUid = hashRFID(rfidUid);

    // 2. Rate limiting
    const now = Date.now();
    const deviceScans = scanAttempts.get(deviceId) || [];
    const recentScans = deviceScans.filter(t => now - t < 60000);
    
    if (recentScans.length >= MAX_SCANS_PER_MINUTE) {
      await db.insert(deviceLogs).values({
        action: 'rate_limit_exceeded',
        source: 'rfid_scan',
        deviceName: deviceId,
        success: false,
        metadata: { reason: 'too_many_requests' },
      });

      return NextResponse.json({ 
        allowed: false, 
        message: 'Rate limit exceeded. Please try again later.' 
      }, { status: 429 });
    }
    
    scanAttempts.set(deviceId, [...recentScans, now]);

    // 3. Update RFID reader health
    await db.insert(systemHealth).values({
      deviceId,
      status: 'online',
      lastHeartbeat: new Date(),
      metadata: { lastScan: now },
    }).onConflictDoUpdate({
      target: systemHealth.deviceId,
      set: { 
        lastHeartbeat: new Date(), 
        status: 'online',
        metadata: { lastScan: now },
      },
    });

    // 4. Find member with team info
    const member = await db.query.members.findFirst({
      where: eq(members.rfidUid, hashedUid),
      with: {
        team: true,
      },
    });

    if (!member || !member.isActive) {
      await db.insert(deviceLogs).values({
        action: 'scan_denied',
        source: 'rfid_scan',
        deviceName: deviceId,
        success: false,
        metadata: { 
          reason: member ? 'inactive_member' : 'invalid_rfid',
          uidHash: hashedUid.substring(0, 8) + '***',
        },
      });
      
      return NextResponse.json({ 
        allowed: false, 
        message: 'Access denied. Invalid card or inactive member.' 
      }, { status: 403 });
    }

    // 5. Check current session status
    const activeSession = await db.query.labSessions.findFirst({
      where: and(
        eq(labSessions.memberId, member.id),
        isNull(labSessions.exitTime)
      ),
      orderBy: [desc(labSessions.entryTime)],
    });

    const isInside = !!activeSession;

    if (isInside) {
      // ========== EXIT FLOW ==========
      const duration = Math.floor(
        (Date.now() - new Date(activeSession.entryTime).getTime()) / 60000
      );

      // Update session
      await db.update(labSessions)
        .set({ 
          exitTime: new Date(), 
          duration 
        })
        .where(eq(labSessions.id, activeSession.id));

      // Log exit
      await db.insert(deviceLogs).values({
        memberId: member.id,
        action: 'member_exit',
        source: 'rfid_scan',
        deviceName: deviceId,
        success: true,
        metadata: { 
          sessionDuration: duration,
          teamId: member.teamId,
        },
      });

      // Check if ANY team members are still inside
      const remainingTeamSessions = await db.query.labSessions.findMany({
        where: and(
          eq(labSessions.teamId, member.teamId),
          isNull(labSessions.exitTime)
        ),
      });

      const isTeamEmpty = remainingTeamSessions.length === 0;

      // Auto turn off ONLY this team's devices if no team members inside
      if (isTeamEmpty) {
        const teamDevices = await db.query.devices.findMany({
          where: eq(devices.teamId, member.teamId),
        });

        for (const device of teamDevices) {
          // Turn off device
          publishMQTT('lab/relay/command', {
            device: device.name,
            action: 'off',
            triggeredBy: 'auto',
            reason: 'team_empty',
            teamId: member.teamId,
          });

          // Update device state
          await db.update(deviceStates)
            .set({
              state: false,
              source: 'auto',
              lastChangedBy: member.id,
              lastChangedAt: new Date(),
            })
            .where(eq(deviceStates.deviceId, device.id));

          // Log action
          await db.insert(deviceLogs).values({
            deviceId: device.id,
            memberId: member.id,
            action: 'auto_off',
            source: 'auto',
            state: false,
            success: true,
            metadata: { reason: 'team_empty' },
          });
        }
      }

      // Get total lab occupancy
      const allActiveSessions = await db.query.labSessions.findMany({
        where: isNull(labSessions.exitTime),
        with: {
          member: true,
          team: true,
        },
      });

      // Send response to ESP32
      return NextResponse.json({
        allowed: true,
        action: 'exit',
        member: { 
          name: member.name,
          id: member.id,
        },
        team: {
          name: member.team?.name,
          isEmpty: isTeamEmpty,
        },
        message: `Goodbye ${member.name}! Session: ${duration} minutes`,
        occupancy: {
          total: allActiveSessions.length,
          byTeam: allActiveSessions.reduce((acc, session) => {
            const teamName = session.team?.name || 'Unknown';
            acc[teamName] = (acc[teamName] || 0) + 1;
            return acc;
          }, {} as Record<string, number>),
        },
      });

    } else {
      // ========== ENTRY FLOW ==========
      
      // Create new session
      await db.insert(labSessions).values({
        memberId: member.id,
        teamId: member.teamId,
        entryTime: new Date(),
        deviceId,
      });

      // Log entry
      await db.insert(deviceLogs).values({
        memberId: member.id,
        action: 'member_entry',
        source: 'rfid_scan',
        deviceName: deviceId,
        success: true,
        metadata: { teamId: member.teamId },
      });

      // Update member last seen
      await db.update(members)
        .set({ lastSeen: new Date() })
        .where(eq(members.id, member.id));

      // Auto turn on ONLY this team's devices
      const teamDevices = await db.query.devices.findMany({
        where: eq(devices.teamId, member.teamId),
      });

      for (const device of teamDevices) {
        // Turn on device
        publishMQTT('lab/relay/command', {
          device: device.name,
          action: 'on',
          triggeredBy: 'auto',
          reason: 'member_entry',
          memberId: member.id,
          teamId: member.teamId,
        });

        // Update device state
        await db.update(deviceStates)
          .set({
            state: true,
            source: 'auto',
            lastChangedBy: member.id,
            lastChangedAt: new Date(),
          })
          .where(eq(deviceStates.deviceId, device.id));

        // Log action
        await db.insert(deviceLogs).values({
          deviceId: device.id,
          memberId: member.id,
          action: 'auto_on',
          source: 'auto',
          state: true,
          success: true,
          metadata: { reason: 'member_entry' },
        });
      }

      // Get current lab occupancy
      const allActiveSessions = await db.query.labSessions.findMany({
        where: isNull(labSessions.exitTime),
        with: {
          member: true,
          team: true,
        },
      });

      // Send response to ESP32
      return NextResponse.json({
        allowed: true,
        action: 'entry',
        member: { 
          name: member.name,
          id: member.id,
        },
        team: {
          name: member.team?.name,
          devicesControlled: teamDevices.map(d => d.name),
        },
        message: `Welcome ${member.name}! Your team's devices are now ON.`,
        occupancy: {
          total: allActiveSessions.length,
          byTeam: allActiveSessions.reduce((acc, session) => {
            const teamName = session.team?.name || 'Unknown';
            acc[teamName] = (acc[teamName] || 0) + 1;
            return acc;
          }, {} as Record<string, number>),
        },
      });
    }

  } catch (error) {
    console.error('❌ RFID scan error:', error);
    
    await db.insert(deviceLogs).values({
      action: 'system_error',
      source: 'rfid_scan',
      success: false,
      metadata: { 
        error: error instanceof Error ? error.message : 'Unknown error',
      },
    }).catch(console.error);

    return NextResponse.json({ 
      allowed: false,
      message: 'System error. Please try again or contact admin.' 
    }, { status: 500 });
  }
}

// Health check endpoint
export async function GET() {
  return NextResponse.json({ 
    status: 'ok',
    service: 'rfid-scan-team-based',
    timestamp: new Date().toISOString(),
  });
}