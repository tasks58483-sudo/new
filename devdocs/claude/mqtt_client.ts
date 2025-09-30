import mqtt, { MqttClient } from 'mqtt';
import { db } from './db';
import { systemHealth } from '@/db/schema';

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
      rejectUnauthorized: true, // Enforce TLS certificate validation
    });

    mqttClient.on('connect', () => {
      console.log('✅ MQTT Connected to HiveMQ Cloud');
      
      // Subscribe to topics
      mqttClient?.subscribe([
        'lab/door/scan',
        'lab/relay/status',
        'lab/health/+', // All device health topics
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

  // Handle device health updates
  if (topic.startsWith('lab/health/')) {
    const deviceId = topic.split('/')[2];
    
    await db.insert(systemHealth).values({
      deviceId,
      status: message.status || 'online',
      lastHeartbeat: new Date(),
      metadata: message,
    }).onConflictDoUpdate({
      target: systemHealth.deviceId,
      set: {
        status: message.status || 'online',
        lastHeartbeat: new Date(),
        metadata: message,
      },
    });
  }

  // Add more message handlers as needed
}

export function publishMQTT(topic: string, message: any): void {
  const client = getMQTTClient();
  
  if (!client.connected) {
    console.warn('⚠️ MQTT not connected, message not sent');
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