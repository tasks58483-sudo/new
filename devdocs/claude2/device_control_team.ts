import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { deviceLogs, deviceStates, devices, members } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import { z } from 'zod';
import { publishMQTT } from '@/lib/mqtt';

// Validation schema
const controlSchema = z.object({
  deviceName: z.string().min(1),
  action: z.enum(['on', 'off', 'toggle']),
});

export async function POST(req: NextRequest) {
  try {
    // Get user info from middleware
    const userId = req.headers.get('x-user-id');
    const userRole = req.headers.get('x-user-role');

    if (!userId) {
      return NextResponse.json({
        success: false,
        message: 'Unauthorized',
      }, { status: 401 });
    }

    // Parse request
    const body = await req.json();
    const validation = controlSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json({
        success: false,
        message: 'Invalid request',
        errors: validation.error.errors,
      }, { status: 400 });
    }

    const { deviceName, action } = validation.data;

    // Get member with team info
    const member = await db.query.members.findFirst({
      where: eq(members.id, parseInt(userId)),
      with: {
        team: true,
      },
    });

    if (!member) {
      return NextResponse.json({
        success: false,
        message: 'Member not found',
      }, { status: 404 });
    }

    // Get device
    const device = await db.query.devices.findFirst({
      where: eq(devices.name, deviceName),
      with: {
        state: true,
        team: true,
      },
    });

    if (!device) {
      return NextResponse.json({
        success: false,
        message: 'Device not found',
      }, { status: 404 });
    }

    // ========== AUTHORIZATION CHECK ==========
    // Admins can control all devices
    // Team members can only control their own team's devices
    if (userRole !== 'admin' && device.teamId !== member.teamId) {
      await db.insert(deviceLogs).values({
        deviceId: device.id,
        memberId: member.id,
        action: 'unauthorized_attempt',
        source: 'manual_app',
        success: false,
        metadata: {
          requestedDevice: deviceName,
          memberTeam: member.teamId,
          deviceTeam: device.teamId,
        },
      });

      return NextResponse.json({
        success: false,
        message: `Access denied. This device belongs to ${device.team?.name}.`,
      }, { status: 403 });
    }

    // Determine final action
    let finalAction = action;
    if (action === 'toggle') {
      finalAction = device.state?.state ? 'off' : 'on';
    }

    const newState = finalAction === 'on';

    // Publish MQTT command
    publishMQTT('lab/relay/command', {
      device: deviceName,
      action: finalAction,
      triggeredBy: 'manual_app',
      userId: member.id,
      teamId: member.teamId,
    });

    // Update device state
    await db.update(deviceStates)
      .set({
        state: newState,
        source: 'manual_app',
        lastChangedBy: member.id,
        lastChangedAt: new Date(),
      })
      .where(eq(deviceStates.deviceId, device.id));

    // Log action
    await db.insert(deviceLogs).values({
      deviceId: device.id,
      memberId: member.id,
      action: `manual_${finalAction}`,
      source: 'manual_app',
      state: newState,
      success: true,
      metadata: {
        deviceName,
        teamId: member.teamId,
      },
    });

    return NextResponse.json({
      success: true,
      message: `${device.name} turned ${finalAction}`,
      device: {
        name: device.name,
        type: device.type,
        state: newState,
        team: device.team?.name,
      },
    });

  } catch (error) {
    console.error('❌ Device control error:', error);
    return NextResponse.json({
      success: false,
      message: 'Failed to control device',
    }, { status: 500 });
  }
}

// GET current device states (filtered by team for non-admins)
export async function GET(req: NextRequest) {
  try {
    const userId = req.headers.get('x-user-id');
    const userRole = req.headers.get('x-user-role');

    if (!userId) {
      return NextResponse.json({
        error: 'Unauthorized',
      }, { status: 401 });
    }

    // Get member info
    const member = await db.query.members.findFirst({
      where: eq(members.id, parseInt(userId)),
    });

    if (!member) {
      return NextResponse.json({
        error: 'Member not found',
      }, { status: 404 });
    }

    // Fetch devices based on role
    let allDevices;
    
    if (userRole === 'admin') {
      // Admins see all devices
      allDevices = await db.query.devices.findMany({
        with: {
          state: true,
          team: true,
          switchState: true,
        },
      });
    } else {
      // Members see only their team's devices
      allDevices = await db.query.devices.findMany({
        where: eq(devices.teamId, member.teamId),
        with: {
          state: true,
          team: true,
          switchState: true,
        },
      });
    }

    // Group by type and team
    const grouped = {
      fans: allDevices
        .filter(d => d.type === 'fan')
        .map(d => ({
          name: d.name,
          state: d.state?.state || false,
          source: d.state?.source || 'unknown',
          team: d.team?.name,
          teamColor: d.team?.color,
          lastChanged: d.state?.lastChangedAt,
          physicalSwitch: d.switchState?.physicalState,
          relayPin: d.relayPin,
        })),
      lights: allDevices
        .filter(d => d.type === 'light')
        .map(d => ({
          name: d.name,
          state: d.state?.state || false,
          source: d.state?.source || 'unknown',
          team: d.team?.name,
          teamColor: d.team?.color,
          lastChanged: d.state?.lastChangedAt,
          physicalSwitch: d.switchState?.physicalState,
          relayPin: d.relayPin,
        })),
    };

    return NextResponse.json({
      devices: grouped,
      userRole,
      userTeam: member.teamId,
    });

  } catch (error) {
    console.error('❌ Error fetching device states:', error);
    return NextResponse.json({
      error: 'Failed to fetch device states',
    }, { status: 500 });
  }
}

// PATCH - Update manual switch sync
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    
    const { deviceName, physicalState, source } = body;

    if (!deviceName || physicalState === undefined) {
      return NextResponse.json({
        error: 'Missing required fields',
      }, { status: 400 });
    }

    // Find device
    const device = await db.query.devices.findFirst({
      where: eq(devices.name, deviceName),
    });

    if (!device) {
      return NextResponse.json({
        error: 'Device not found',
      }, { status: 404 });
    }

    // Update device state to match physical switch
    await db.update(deviceStates)
      .set({
        state: physicalState,
        source: source || 'manual_switch',
        lastChangedAt: new Date(),
      })
      .where(eq(deviceStates.deviceId, device.id));

    // Log the switch event
    await db.insert(deviceLogs).values({
      deviceId: device.id,
      action: `switch_${physicalState ? 'on' : 'off'}`,
      source: 'manual_switch',
      state: physicalState,
      success: true,
      metadata: {
        syncedFrom: source || 'esp32',
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Device state synced with physical switch',
    });

  } catch (error) {
    console.error('❌ Switch sync error:', error);
    return NextResponse.json({
      error: 'Failed to sync switch state',
    }, { status: 500 });
  }
}