import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { deviceLogs, deviceStates } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { publishMQTT } from '@/lib/mqtt';

// Validation schema
const controlSchema = z.object({
  device: z.enum([
    'fan_1', 'fan_2', 'fan_3', 'fan_4',
    'light_1', 'light_2', 'light_3', 'light_4',
    'all_fans', 'all_lights', 'all_devices'
  ]),
  action: z.enum(['on', 'off', 'toggle']),
  memberId: z.number().optional(),
});

export async function POST(req: NextRequest) {
  try {
    // Get user ID from middleware headers
    const userId = req.headers.get('x-user-id');
    const userRole = req.headers.get('x-user-role');

    // Parse request body
    const body = await req.json();
    const validation = controlSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json({
        success: false,
        message: 'Invalid request',
        errors: validation.error.errors,
      }, { status: 400 });
    }

    const { device, action, memberId } = validation.data;

    // Handle toggle action
    let finalAction = action;
    if (action === 'toggle') {
      const currentState = await db.query.deviceStates.findFirst({
        where: eq(deviceStates.deviceName, device),
      });
      finalAction = currentState?.state ? 'off' : 'on';
    }

    // Publish MQTT command to relay ESP32
    publishMQTT('lab/relay/command', {
      device,
      action: finalAction,
      triggeredBy: 'manual',
      userId: memberId || userId,
    });

    // Update database
    await updateDeviceStates(device, finalAction, memberId || parseInt(userId || '0'));

    // Log action
    await db.insert(deviceLogs).values({
      memberId: memberId || parseInt(userId || '0'),
      action: `${device}_${finalAction}`,
      triggeredBy: 'manual',
      deviceName: device,
      success: true,
    });

    return NextResponse.json({
      success: true,
      message: `${device} turned ${finalAction}`,
      device,
      action: finalAction,
    });

  } catch (error) {
    console.error('❌ Device control error:', error);
    return NextResponse.json({
      success: false,
      message: 'Failed to control device',
    }, { status: 500 });
  }
}

// GET current device states
export async function GET() {
  try {
    const states = await db.query.deviceStates.findMany();
    
    const formatted = {
      fans: states
        .filter(s => s.deviceName.startsWith('fan_'))
        .map(s => ({
          name: s.deviceName,
          state: s.state,
          lastChanged: s.lastChangedAt,
        })),
      lights: states
        .filter(s => s.deviceName.startsWith('light_'))
        .map(s => ({
          name: s.deviceName,
          state: s.state,
          lastChanged: s.lastChangedAt,
        })),
    };

    return NextResponse.json(formatted);
  } catch (error) {
    console.error('❌ Error fetching device states:', error);
    return NextResponse.json({
      error: 'Failed to fetch device states',
    }, { status: 500 });
  }
}

// Helper function to update device states
async function updateDeviceStates(
  device: string,
  action: string,
  memberId: number
) {
  const newState = action === 'on';

  if (device.startsWith('all_')) {
    // Update multiple devices
    const prefix = device === 'all_fans' ? 'fan_' : 
                   device === 'all_lights' ? 'light_' : '';
    
    if (device === 'all_devices') {
      // Update all fans and lights
      await db.update(deviceStates)
        .set({
          state: newState,
          lastChangedBy: memberId,
          lastChangedAt: new Date(),
        });
    } else {
      // Update specific group
      const deviceNames = Array.from({ length: 4 }, (_, i) => `${prefix}${i + 1}`);
      
      for (const name of deviceNames) {
        await db.update(deviceStates)
          .set({
            state: newState,
            lastChangedBy: memberId,
            lastChangedAt: new Date(),
          })
          .where(eq(deviceStates.deviceName, name));
      }
    }
  } else {
    // Update single device
    await db.update(deviceStates)
      .set({
        state: newState,
        lastChangedBy: memberId,
        lastChangedAt: new Date(),
      })
      .where(eq(deviceStates.deviceName, device));
  }
}