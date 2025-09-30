import { db } from '@/lib/db';
import { members, deviceStates } from './schema';
import crypto from 'crypto';

function hashRFID(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex').substring(0, 16);
}

async function seed() {
  console.log('🌱 Seeding database...');

  try {
    // 1. Seed members (example data - replace with real RFID tokens)
    const memberData = [
      { name: 'Rajesh Kumar', email: 'rajesh@lab.com', rfid: 'A1B2C3D4E5F6', role: 'admin' },
      { name: 'Priya Sharma', email: 'priya@lab.com', rfid: '1234567890AB', role: 'member' },
      { name: 'Amit Patel', email: 'amit@lab.com', rfid: 'FEDCBA098765', role: 'member' },
      { name: 'Neha Singh', email: 'neha@lab.com', rfid: '11223344AABB', role: 'member' },
      { name: 'Rohit Verma', email: 'rohit@lab.com', rfid: 'AABBCCDD1122', role: 'member' },
      // Add remaining 25 members...
    ];

    console.log('Adding members...');
    for (const member of memberData) {
      await db.insert(members).values({
        name: member.name,
        email: member.email,
        rfidToken: hashRFID(member.rfid),
        role: member.role,
        isActive: true,
      }).onConflictDoNothing();
    }
    console.log(`✅ Added ${memberData.length} members`);

    // 2. Initialize device states
    const devices = [
      'fan_1', 'fan_2', 'fan_3', 'fan_4',
      'light_1', 'light_2', 'light_3', 'light_4',
    ];

    console.log('Initializing device states...');
    for (const device of devices) {
      await db.insert(deviceStates).values({
        deviceName: device,
        state: false,
        autoMode: true,
      }).onConflictDoNothing();
    }
    console.log(`✅ Initialized ${devices.length} devices`);

    console.log('✅ Seeding complete!');
  } catch (error) {
    console.error('❌ Seeding failed:', error);
    process.exit(1);
  }
}

seed();