# 🚀 Robotics Lab System - Complete Setup Guide

## 📋 Table of Contents
1. [Hardware Requirements](#hardware-requirements)
2. [Database Setup](#database-setup)
3. [Next.js Backend Setup](#nextjs-backend-setup)
4. [ESP32 Setup](#esp32-setup)
5. [Testing](#testing)
6. [Production Deployment](#production-deployment)

---

## 🔧 Hardware Requirements

### Components List

#### ESP32-1 (RFID Reader)
- **ESP32 DevKit v1** × 1
- **RC522 RFID Reader** × 1
- **Jumper wires**
- **Breadboard**

#### ESP32-2 (Relay Controller)
- **ESP32 DevKit v1** × 1
- **8-Channel Relay Module** (5V, optocoupler isolated) × 1
- **Manual Switches** (SPDT/toggle) × 8
- **12V Power Supply** (for relays)
- **Jumper wires**

#### Devices
- **12V DC Fans** × 4
- **LED Lights** (12V DC or AC via relay) × 4

#### Miscellaneous
- **RFID Cards/Tags** (13.56 MHz, ISO14443A) × 20+
- **Power adapters** for ESP32s
- **Enclosures** for ESP32 modules

---

## 📡 Hardware Wiring Diagrams

### ESP32-1 + RC522 Wiring
```
RC522 Pin    →    ESP32 Pin
━━━━━━━━━━━━━━━━━━━━━━━━━━━
SDA (SS)     →    GPIO 5
SCK          →    GPIO 18
MOSI         →    GPIO 23
MISO         →    GPIO 19
IRQ          →    (not connected)
GND          →    GND
RST          →    GPIO 22
3.3V         →    3.3V
```

### ESP32-2 + 8-Channel Relay + Switches
```
Relay Module:
━━━━━━━━━━━━━━━━━━━━━━━━━━━
VCC          →    5V (external supply recommended)
GND          →    GND
IN1 (Fan 1)  →    GPIO 13
IN2 (Light 1)→    GPIO 12
IN3 (Fan 2)  →    GPIO 14
IN4 (Light 2)→    GPIO 27
IN5 (Fan 3)  →    GPIO 26
IN6 (Light 3)→    GPIO 25
IN7 (Fan 4)  →    GPIO 33
IN8 (Light 4)→    GPIO 32

Manual Switches (with pull-up resistors):
━━━━━━━━━━━━━━━━━━━━━━━━━━━
Switch 1     →    GPIO 34 (Fan 1)
Switch 2     →    GPIO 35 (Light 1)
Switch 3     →    GPIO 36 (Fan 2)
Switch 4     →    GPIO 39 (Light 2)
Switch 5     →    GPIO 4  (Fan 3)
Switch 6     →    GPIO 2  (Light 3)
Switch 7     →    GPIO 15 (Fan 4)
Switch 8     →    GPIO 0  (Light 4)

Each switch: [GPIO] ━━ Switch ━━ [GND]
(ESP32 internal pull-ups enabled in code)

Relay Outputs:
━━━━━━━━━━━━━━━━━━━━━━━━━━━
COM (Common) →    12V+ (power supply)
NO (Normally Open) → Device positive terminal
Device negative → 12V- (ground)
```

---

## 🗄️ Database Setup

### 1. Create Neon Database

```bash
# Go to https://neon.tech
# Create a new project: "robotics-lab"
# Copy the connection string
```

### 2. Configure Environment Variables

Create `.env.local`:
```bash
# Database
DATABASE_URL="postgresql://user:pass@ep-xxx.neon.tech/roboticslab?sslmode=require"

# MQTT (HiveMQ Cloud)
MQTT_BROKER="xxxxx.hivemq.cloud"
MQTT_PORT="8883"
MQTT_USERNAME="your_username"
MQTT_PASSWORD="your_password"
MQTT_CLIENT_ID="nextjs_backend"

# Authentication
JWT_SECRET="your-super-secret-32-char-string"
ADMIN_API_KEY="your-admin-api-key-for-esp32"

# App
NEXT_PUBLIC_APP_URL="http://localhost:3000"
NODE_ENV="development"
```

### 3. Initialize Database

```bash
# Install dependencies
npm install

# Generate migrations
npm run db:generate

# Push schema to database
npm run db:push

# Seed initial data (4 teams, devices, members)
npm run db:seed
```

### 4. Verify Database

After seeding, you should see:
- **4 Teams** (Robotics, IoT, Drone, Automation)
- **8 Devices** (4 fans + 4 lights)
- **19 Members** (4-5 per team + 1 admin)

---

## 🌐 Next.js Backend Setup

### 1. Install Dependencies

```bash
npm install @neondatabase/serverless drizzle-orm drizzle-kit \
  mqtt jose zod recharts lucide-react \
  class-variance-authority clsx tailwind-merge tailwindcss-animate \
  @radix-ui/react-dialog @radix-ui/react-dropdown-menu \
  @radix-ui/react-switch @radix-ui/react-label @radix-ui/react-slot \
  @radix-ui/react-toast @radix-ui/react-alert-dialog
```

### 2. Setup shadcn/ui

```bash
npx shadcn-ui@latest init
npx shadcn-ui@latest add button card switch badge alert dialog table toast
```

### 3. File Structure

```
src/
├── app/
│   ├── api/
│   │   ├── rfid-scan/route.ts       ← Team-based RFID handler
│   │   ├── device-control/route.ts  ← Manual device control
│   │   └── health/route.ts
│   ├── (dashboard)/
│   │   └── dashboard/page.tsx
│   └── layout.tsx
├── db/
│   ├── schema.ts                    ← Generated schema
│   └── seed.ts                      ← Seed script
├── lib/
│   ├── db.ts
│   └── mqtt.ts                      ← MQTT client
└── middleware.ts                    ← Auth middleware
```

### 4. Run Development Server

```bash
npm run dev
# Open http://localhost:3000
```

---

## 🤖 ESP32 Setup

### 1. Install Arduino IDE & Libraries

**Required Libraries:**
- ESP32 Board Support (Espressif)
- MFRC522 (by GithubCommunity)
- PubSubClient (by Nick O'Leary)
- ArduinoJson (by Benoit Blanchon)

**Installation:**
```
Arduino IDE → Tools → Manage Libraries
Search and install each library
```

### 2. Configure ESP32-1 (RFID Reader)

1. Open `ESP32-1_RFID_Reader.ino`
2. Update WiFi credentials:
```cpp
const char* WIFI_SSID = "YourWiFiName";
const char* WIFI_PASSWORD = "YourWiFiPassword";
```

3. Update MQTT credentials (from HiveMQ Cloud):
```cpp
const char* MQTT_BROKER = "xxxxx.hivemq.cloud";
const char* MQTT_USERNAME = "your_mqtt_username";
const char* MQTT_PASSWORD = "your_mqtt_password";
```

4. Upload to ESP32-1

### 3. Configure ESP32-2 (Relay Controller)

1. Open `ESP32-2_Relay_Controller.ino`
2. Update WiFi & MQTT credentials (same as ESP32-1)
3. Verify pin mapping matches your wiring
4. Upload to ESP32-2

### 4. Test Hardware

**ESP32-1 Test:**
```
1. Open Serial Monitor (115200 baud)
2. You should see: "✅ System Ready - Waiting for RFID cards..."
3. Tap an RFID card → Should show UID
```

**ESP32-2 Test:**
```
1. Open Serial Monitor (115200 baud)
2. You should see: "✅ System Ready - Listening for commands..."
3. Toggle a manual switch → Should see state change
4. Relay should click and LED should turn on
```

---

## 🧪 Testing

### 1. Test RFID Scan (Entry)

**Using curl:**
```bash
curl -X POST http://localhost:3000/api/rfid-scan \
  -H "Content-Type: application/json" \
  -H "x-api-key: your-admin-api-key" \
  -d '{
    "rfidUid": "A1B2C3D4",
    "deviceId": "esp32_rfid"
  }'
```

**Expected Response:**
```json
{
  "allowed": true,
  "action": "entry",
  "member": {
    "name": "Rajesh Kumar",
    "id": 1
  },
  "team": {
    "name": "Robotics Team",
    "devicesControlled": ["fan_1", "light_1"]
  },
  "message": "Welcome Rajesh Kumar! Your team's devices are now ON."
}
```

**What happens:**
- ✅ Member logged as "inside"
- ✅ Team 1 devices (fan_1, light_1) turn ON
- ✅ MQTT command sent to ESP32-2
- ✅ Relays activate

### 2. Test Device Control (Manual Override)

**Using curl:**
```bash
# Login first (get JWT token)
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "rajesh@lab.com",
    "password": "password123"
  }'

# Control device (use token in cookie)
curl -X POST http://localhost:3000/api/device-control \
  -H "Content-Type: application/json" \
  -H "Cookie: auth_token=your-jwt-token" \
  -d '{
    "deviceName": "fan_1",
    "action": "off"
  }'
```

### 3. Test Manual Switch

1. Toggle physical switch on ESP32-2
2. Check Serial Monitor → Should see "⚡ fan_1 → OFF [manual_switch]"
3. Check dashboard → Device state should update in real-time

### 4. Test Exit Flow

```bash
# Scan same card again (Rajesh exits)
curl -X POST http://localhost:3000/api/rfid-scan \
  -H "Content-Type: application/json" \
  -H "x-api-key: your-admin-api-key" \
  -d '{
    "rfidUid": "A1B2C3D4",
    "deviceId": "esp32_rfid"
  }'
```

**Expected:**
- ✅ Session closed with duration
- ✅ If last team member → Team devices turn OFF
- ✅ Other teams' devices remain in their state

---

## 🔒 Security Checklist

### Before Production:

- [ ] Change all default passwords
- [ ] Generate strong JWT_SECRET (32+ chars)
- [ ] Generate unique ADMIN_API_KEY
- [ ] Enable HTTPS/TLS everywhere
- [ ] Use proper MQTT TLS certificates (not `.setInsecure()`)
- [ ] Implement rate limiting (use Redis/Upstash)
- [ ] Add CORS restrictions
- [ ] Enable database backups
- [ ] Setup monitoring (Sentry/LogRocket)
- [ ] Test authentication flows
- [ ] Audit device control permissions
- [ ] Document all API endpoints

---

## 🚀 Production Deployment

### Option 1: Vercel (Recommended for Next.js)

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel

# Set environment variables in Vercel dashboard
# IMPORTANT: Deploy MQTT handler separately (Vercel doesn't support persistent connections)
```

### Option 2: Railway/Render (Supports WebSockets)

```bash
# Railway supports WebSockets and persistent MQTT
# Better for production if you need real-time features

# Install Railway CLI
npm i -g @railway/cli

# Deploy
railway up
```

### MQTT Production Setup

**Option A: Separate MQTT Service**
- Deploy Node.js MQTT handler on Railway/Render
- Use Redis for pub/sub between Next.js and MQTT service

**Option B: Use MQTT Bridge**
- AWS IoT Core
- Azure IoT Hub
- Google Cloud IoT

---

## 📊 Monitoring & Maintenance

### Health Check Endpoints

```bash
# Check API health
curl http://localhost:3000/api/health

# Check RFID scan service
curl http://localhost:3000/api/rfid-scan

# Check device control
curl http://localhost:3000/api/device-control
```

### ESP32 Heartbeats

Both ESP32s send heartbeats every 30 seconds:
- `lab/health/esp32_rfid`
- `lab/health/esp32_relay`

Monitor in database: `system_health` table

### Logs

- **Device Logs:** `device_logs` table (all actions)
- **Lab Sessions:** `lab_sessions` table (entry/exit tracking)
- **System Health:** `system_health` table (ESP32 status)

---

## 🐛 Troubleshooting

### ESP32 won't connect to WiFi
```cpp
// Check credentials
// Ensure 2.4GHz WiFi (ESP32 doesn't support 5GHz)
// Check Serial Monitor for error messages
```

### MQTT connection fails
```cpp
// Verify HiveMQ Cloud credentials
// Check firewall (port 8883)
// Ensure TLS is enabled
```

### RFID not reading cards
```cpp
// Check wiring (especially SDA, SCK, MOSI, MISO)
// Verify 3.3V power (NOT 5V)
// Test with known-good card
// Check RC522 version in Serial Monitor
```

### Relays not switching
```cpp
// Verify relay module power (5V external recommended)
// Check GPIO pin assignments
// Test with manual digitalWrite() in code
// Ensure relay is Active LOW (most modules are)
```

### Database connection fails
```
// Check DATABASE_URL format
// Ensure Neon project is running
// Test connection with: npm run db:studio
```

---

## 📞 Support

For issues:
1. Check Serial Monitor outputs
2. Review MQTT logs in Next.js console
3. Check `device_logs` table in database
4. Verify all environment variables are set

---

## 🎉 Success Checklist

- [ ] Database seeded with teams & members
- [ ] ESP32-1 reading RFID cards
- [ ] ESP32-2 controlling relays
- [ ] MQTT messages flowing
- [ ] API responding to scans
- [ ] Team-based access working
- [ ] Manual switches syncing
- [ ] Dashboard displaying data
- [ ] Admin can control all devices
- [ ] Members can control only their team's devices

**You're done! Welcome to your smart robotics lab! 🎊**