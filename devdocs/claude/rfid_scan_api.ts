import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { members, labSessions, deviceLogs, systemHealth } from '@/db/schema';
import { eq, isNull, and, desc } from 'drizzle-orm';
import { z } from 'zod';
import crypto from 'crypto';
import { publishMQTT } from '@/lib/mqtt';

// Rate limiting store (use Redis in production)
const scanAttempts = new Map<string, number[]>();
const MAX_SCANS_PER_MINUTE = 10;

// Hash RFID token for security
function hashRFID(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex').substring(0, 16);
}

// Validation schema
const scanSchema = z.object({
  rfidToken: z.string().min(8).max(16).regex(/^[A-F0-9]+$/i),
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

    const { rfidToken, deviceId } = validation.data;
    const hashedToken = hashRFID(rfidToken);

    // 2. Rate limiting
    const now = Date.now();
    const deviceScans = scanAttempts.get(deviceId) || [];
    const recentScans = deviceScans.filter(t => now - t < 60000);
    
    if (recentScans.length >= MAX_SCANS_PER_MINUTE) {
      await db.insert(deviceLogs).values({
        action: 'rate_limit_exceeded',
        triggeredBy: 'auto',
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

    // 3. Update device health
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

    // 4. Find member
    const member = await db.query.members.findFirst({
      where: eq(members.rfidToken, hashedToken),
    });

    if (!member || !member.isActive) {
      await db.insert(deviceLogs).values({
        action: 'scan_denied',
        triggeredBy: 'auto',
        deviceName: deviceId,
        success: false,
        metadata: { 
          reason: member ? 'inactive_member' : 'invalid_rfid',
          rfidHash: hashedToken.substring(0, 4) + '***', // Partial hash for debugging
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
        action: 'exit',
        triggeredBy: 'auto',
        deviceName: deviceId,
        success: true,
        metadata: { sessionDuration: duration },
      });

      // Check if lab is now empty
      const remainingSessions = await db.query.labSessions.findMany({
        where: isNull(labSessions.exitTime),
      });

      const isEmpty = remainingSessions.length === 0;

      // Auto turn off devices if empty
      if (isEmpty) {
        publishMQTT('lab/relay/command', {
          device: 'all_lights',
          action: 'off',
          triggeredBy: 'auto',
          reason: 'lab_empty',
        });

        publishMQTT('lab/relay/command', {
          device: 'all_fans',
          action: 'off',
          triggeredBy: 'auto',
          reason: 'lab_empty',
        });
      }

      // Send response to ESP32
      return NextResponse.json({
        allowed: true,
        action: 'exit',
        member: { 
          name: member.name,
          id: member.id,
        },
        message: `Goodbye ${member.name}! Session: ${duration} minutes`,
        labEmpty: isEmpty,
        occupancy: remainingSessions.length,
      });

    } else {
      // ========== ENTRY FLOW ==========
      
      // Create new session
      await db.insert(labSessions).values({
        memberId: member.id,
        entryTime: new Date(),
        deviceId,
      });

      // Log entry
      await db.insert(deviceLogs).values({
        memberId: member.id,
        action: 'entry',
        triggeredBy: 'auto',
        deviceName: deviceId,
        success: true,
      });

      // Update member last seen
      await db.update(members)
        .set({ lastSeen: new Date() })
        .where(eq(members.id, member.id));

      // Auto turn on lights
      publishMQTT('lab/relay/command', {
        device: 'all_lights',
        action: 'on',
        triggeredBy: 'auto',
        reason: 'member_entry',
        memberId: member.id,
      });

      // Get current occupancy
      const allActiveSessions = await db.query.labSessions.findMany({
        where: isNull(labSessions.exitTime),
      });

      // Send response to ESP32
      return NextResponse.json({
        allowed: true,
        action: 'entry',
        member: { 
          name: member.name,
          id: member.id,
        },
        message: `Welcome ${member.name}!`,
        occupancy: allActiveSessions.length,
      });
    }

  } catch (error) {
    console.error('❌ RFID scan error:', error);
    
    // Log system error
    await db.insert(deviceLogs).values({
      action: 'system_error',
      triggeredBy: 'auto',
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
    service: 'rfid-scan',
    timestamp: new Date().toISOString(),
  });
}