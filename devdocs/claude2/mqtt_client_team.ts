import mqtt, { MqttClient } from 'mqtt';
import { db } from './db';
import { systemHealth, deviceStates, devices, switchStates } from '@/db/schema';
import { eq } from 'drizzle-orm';

let mqttClient: MqttClient | null = null;

interface MQTTConfig {
  broker: string;
  port: number;
  username: string;
  password: string;
  clientId: string;
}

const config: MQTTConfig = {
  broker: process.env.MQTT_BROKER || '',
  port: parseInt(process.env.MQTT_PORT || '8883'),
  username: process.env.MQTT_USERNAME || '',
  password: process.env.MQTT_PASSWORD || '',
  clientId: process.env.MQTT_CLIENT_ID || 'nextjs_backend',
};

export function getMQTTClient(): MqttClient {
  if (!mqttClient) {
    const brokerUrl = `mqtts://${config.broker}:${config.port}`;
    
    mqttClient = mqtt.connect(brokerUrl, {
      username: config.username,
      password: config.password,
      clientId: config.clientId,
      clean: true,
      reconnectPeriod: 5000,
      connectTimeout: 30000,
      rejectUnauthorized: true,
    });

    mqttClient.on('connect', () => {
      console.log('✅ MQTT Connected to HiveMQ Cloud');
      
      // Subscribe to topics
      mqttClient?.subscribe([
        'lab/rfid/scan',
        'lab/relay/status',
        'lab/switch/state',
        'lab/health/+',
      ], (err) => {
        if (err) {
          console.error('❌ MQTT Subscription error:', err);
        } else {
          console.log('✅ MQTT Subscribed to topics');
        }
      });
    });

    mqttClient.on('error', (error) => {
      console.error('❌ MQTT Error:', error);
    });

    mqttClient.on('reconnect', () => {
      console.log('🔄 MQTT Reconnecting...');
    });

    mqttClient.on('offline', () => {
      console.warn('⚠️ MQTT Client offline');
    });

    mqttClient.on('message', async (topic, payload) => {
      try {
        const message = JSON.parse(payload.toString());
        await handleMQTTMessage(topic, message);
      } catch (error) {
        console.error('Error handling MQTT message:', error);
      }
    });
  }

  return mqttClient;
}

async function handleMQTTMessage(topic: string, message: any) {
  console.log(`📨 MQTT Message [${topic}]:`, message);

  // ========== DEVICE HEALTH ==========
  if (topic.startsWith('lab/health/')) {
    const deviceId = topic.split('/')[2];
    
    await db.insert(systemHealth).values({
      deviceId,
      status: message.status || 'online',
      lastHeartbeat: new Date(),
      ipAddress: message.wifiIP,
      firmwareVersion: message.firmwareVersion,
      metadata: message,
    }).onConflictDoUpdate({
      target: systemHealth.deviceId,
      set: {
        status: message.status || 'online',
        lastHeartbeat: new Date(),
        ipAddress: message.wifiIP,
        metadata: message,
      },
    });
  }

  // ========== RELAY STATUS UPDATE ==========
  if (topic === 'lab/relay/status') {
    // ESP32-2 sends all relay states periodically
    if (message.devices && Array.isArray(message.devices)) {
      for (const deviceData of message.devices) {
        const device = await db.query.devices.findFirst({
          where: eq(devices.name, deviceData.name),
        });

        if (device) {
          await db.update(deviceStates)
            .set({
              state: deviceData.state,
              lastChangedAt: new Date(),
            })
            .where(eq(deviceStates.deviceId, device.id));
        }
      }
      
      console.log('✅ Relay states synced from ESP32-2');
    }
  }

  // ========== MANUAL SWITCH STATE ==========
  if (topic === 'lab/switch/state') {
    // ESP32-2 detected manual switch toggle
    const { device: deviceName, state, source } = message;

    const device = await db.query.devices.findFirst({
      where: eq(devices.name, deviceName),
    });

    if (device) {
      // Update device state
      await db.update(deviceStates)
        .set({
          state,
          source: 'manual_switch',
          lastChangedAt: new Date(),
        })
        .where(eq(deviceStates.deviceId, device.id));

      // Update switch state tracking
      await db.insert(switchStates).values({
        deviceId: device.id,
        physicalState: state,
        lastSynced: new Date(),
        syncSource: source || 'esp32',
      }).onConflictDoUpdate({
        target: switchStates.deviceId,
        set: {
          physicalState: state,
          lastSynced: new Date(),
          syncSource: source || 'esp32',
        },
      });

      console.log(`🔘 Manual switch: ${deviceName} → ${state ? 'ON' : 'OFF'}`);

      // TODO: Broadcast to WebSocket clients for real-time dashboard update
      // broadcastToClients({ type: 'switch_update', device: deviceName, state });
    }
  }

  // ========== RFID SCAN ==========
  if (topic === 'lab/rfid/scan') {
    // This is handled by the API route, but we can log it here
    console.log('📇 RFID Scan received via MQTT:', message.rfidUid?.substring(0, 8) + '***');
  }
}

export function publishMQTT(topic: string, message: any): void {
  const client = getMQTTClient();
  
  if (!client.connected) {
    console.warn('⚠️ MQTT not connected, queuing message...');
    // In production, use a message queue (Redis/RabbitMQ)
    return;
  }

  const payload = typeof message === 'string' ? message : JSON.stringify(message);
  
  client.publish(topic, payload, { qos: 1 }, (err) => {
    if (err) {
      console.error('❌ MQTT Publish error:', err);
    } else {
      console.log(`✅ MQTT Published to ${topic}`);
    }
  });
}

export function closeMQTTClient(): void {
  if (mqttClient) {
    mqttClient.end();
    mqttClient = null;
  }
}

// Initialize MQTT client on module load (for serverless warm-up)
if (process.env.NODE_ENV === 'production') {
  getMQTTClient();
}