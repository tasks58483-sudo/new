# ⚡ Quick Start Checklist - Robotics Lab System

## 🎯 Goal
Get your team-based RFID lab system running in **3-4 hours**

---

## Phase 1: Database Setup (30 mins)

### ✅ Step 1: Create Neon Database
- [ ] Go to [neon.tech](https://neon.tech) and create account
- [ ] Create new project: "robotics-lab"
- [ ] Copy connection string
- [ ] Save in `.env.local` as `DATABASE_URL`

### ✅ Step 2: Setup HiveMQ MQTT
- [ ] Go to [console.hivemq.cloud](https://console.hivemq.cloud)
- [ ] Create free cluster
- [ ] Create credentials (username/password)
- [ ] Save broker URL, port (8883), username, password in `.env.local`

### ✅ Step 3: Initialize Project
```bash
# Clone/create Next.js project
npx create-next-app@latest robotics-lab --typescript --tailwind --app --src-dir
cd robotics-lab

# Install dependencies
npm install @neondatabase/serverless drizzle-orm drizzle-kit \
  mqtt jose zod recharts lucide-react \
  class-variance-authority clsx tailwind-merge

# Copy provided files
# - src/db/schema.ts
# - src/db/seed.ts
# - src/lib/db.ts
# - src/lib/mqtt.ts
# - src/app/api/rfid-scan/route.ts
# - src/app/api/device-control/route.ts
# - middleware.ts

# Generate migrations
npm run db:generate

# Push to database
npm run db:push

# Seed data
npm run db:seed
```

**✅ Verify:** Check Neon dashboard → Should see 5 tables with data

---

## Phase 2: Hardware Assembly (60 mins)

### ✅ ESP32-1 (RFID Reader)

**Wiring:**
```
RC522 → ESP32
SDA   → GPIO 5
SCK   → GPIO 18
MOSI  → GPIO 23
MISO  → GPIO 19
RST   → GPIO 22
3.3V  → 3.3V
GND   → GND
```

**Programming:**
- [ ] Install Arduino IDE
- [ ] Install libraries: MFRC522, PubSubClient, ArduinoJson
- [ ] Open `ESP32-1_RFID_Reader.ino`
- [ ] Update WiFi credentials
- [ ] Update MQTT credentials
- [ ] Upload to ESP32
- [ ] Open Serial Monitor (115200 baud)
- [ ] Should see: "✅ System Ready"

**Test:**
- [ ] Tap RFID card → Should show UID in Serial Monitor

---

### ✅ ESP32-2 (Relay Controller)

**Wiring:**
```
Relay Module → ESP32
IN1 (Fan 1)  → GPIO 13
IN2 (Light 1)→ GPIO 12
IN3 (Fan 2)  → GPIO 14
IN4 (Light 2)→ GPIO 27
IN5 (Fan 3)  → GPIO 26
IN6 (Light 3)→ GPIO 25
IN7 (Fan 4)  → GPIO 33
IN8 (Light 4)→ GPIO 32
VCC          → 5V (external)
GND          → GND

Manual Switches → ESP32
Switch 1     → GPIO 34 (to GND)
Switch 2     → GPIO 35 (to GND)
...etc
```

**Programming:**
- [ ] Open `ESP32-2_Relay_Controller.ino`
- [ ] Update WiFi & MQTT credentials
- [ ] Verify pin mapping
- [ ] Upload to ESP32
- [ ] Open Serial Monitor
- [ ] Should see: "✅ System Ready"

**Test:**
- [ ] Toggle manual switch → Should see state change + relay click
- [ ] Check MQTT messages in Next.js console

---

## Phase 3: Backend Testing (45 mins)

### ✅ Start Next.js Server
```bash
npm run dev
# Open http://localhost:3000
```

### ✅ Test RFID Scan API

**Test Entry (using curl or Postman):**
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
  "member": { "name": "Rajesh Kumar", "id": 1 },
  "team": { "name": "Robotics Team", "devicesControlled": ["fan_1", "light_1"] },
  "message": "Welcome Rajesh Kumar! Your team's devices are now ON."
}
```

**What should happen:**
- [ ] ✅ Next.js logs the scan
- [ ] ✅ Database: New entry in `lab_sessions`
- [ ] ✅ MQTT: Command sent to ESP32-2
- [ ] ✅ ESP32-2 Serial: "⚡ fan_1 → ON"
- [ ] ✅ Relay clicks, fan/light turns ON

**Test Exit (scan same card again):**
```bash
# Same curl command
```

**Expected:**
- [ ] ✅ Session closed in database
- [ ] ✅ If last team member → Devices turn OFF
- [ ] ✅ Other teams' devices unaffected

---

### ✅ Test Manual Device Control

**Login (get JWT token):**
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "rajesh@lab.com",
    "password": "password123"
  }'
```

**Control Device:**
```bash
curl -X POST http://localhost:3000/api/device-control \
  -H "Content-Type: application/json" \
  -H "Cookie: auth_token=YOUR_JWT_TOKEN" \
  -d '{
    "deviceName": "fan_1",
    "action": "off"
  }'
```

**Expected:**
- [ ] ✅ Device turns off
- [ ] ✅ State updated in database
- [ ] ✅ Log entry created

---

### ✅ Test Team Permissions

**Try to control another team's device:**
```bash
# Rajesh (Team 1) tries to control Team 2's fan
curl -X POST http://localhost:3000/api/device-control \
  -H "Content-Type: application/json" \
  -H "Cookie: auth_token=RAJESH_TOKEN" \
  -d '{
    "deviceName": "fan_2",
    "action": "on"
  }'
```

**Expected:**
```json
{
  "success": false,
  "message": "Access denied. This device belongs to IoT Team."
}
```

**Admin Test:**
```bash
# Login as admin
curl -X POST http://localhost:3000/api/auth/login \
  -d '{ "email": "admin@lab.com", "password": "admin123" }'

# Control any device → Should work
```

---

## Phase 4: End-to-End Test (30 mins)

### ✅ Full Flow Test

**Scenario: Team 1 member enters lab**

1. **Tap RFID card (Rajesh - Team 1)**
   - [ ] ESP32-1 Serial: Shows UID
   - [ ] Next.js console: Logs entry
   - [ ] Database: New session created
   - [ ] MQTT: Commands sent
   - [ ] ESP32-2: fan_1 and light_1 turn ON
   - [ ] Other teams' devices: Remain OFF

2. **Manual switch override**
   - [ ] Toggle switch 1 (Fan 1)
   - [ ] ESP32-2: "⚡ fan_1 → OFF [manual_switch]"
   - [ ] Database: State updated, source = "manual_switch"

3. **Team 2 member enters**
   - [ ] Tap another card (Rohit - Team 2)
   - [ ] fan_2 and light_2 turn ON
   - [ ] Team 1 devices: Remain in current state

4. **Rajesh exits**
   - [ ] Tap Rajesh's card again
   - [ ] Session closed (duration logged)
   - [ ] Check: Is Rajesh the last Team 1 member?
     - If YES → fan_1, light_1 turn OFF
     - If NO → Devices stay ON

5. **Team 2 devices**
   - [ ] Should still be ON (Team 2 member inside)

---

## Phase 5: Dashboard (Optional - 60 mins)

### ✅ Create Basic Dashboard

**Create these components:**
- [ ] `src/components/dashboard/Sidebar.tsx`
- [ ] `src/components/dashboard/TopBar.tsx`
- [ ] `src/app/(dashboard)/layout.tsx`
- [ ] `src/app/(dashboard)/dashboard/page.tsx`

**Dashboard should show:**
- [ ] Current occupancy (total + by team)
- [ ] Device states (with team colors)
- [ ] Recent activity log
- [ ] Quick device controls

---

## 🎉 Success Criteria

### Minimum Viable System (MVP)

- [x] Database seeded with 4 teams, 8 devices, 19 members
- [x] ESP32-1 reading RFID cards and publishing to MQTT
- [x] ESP32-2 controlling relays via MQTT
- [x] Next.js API processing scans correctly
- [x] Team-based access control working
- [x] Manual switches syncing to database
- [x] Admin can control all devices
- [x] Members can only control their team's devices

---

## 🐛 Common Issues & Fixes

### ESP32 won't connect to WiFi
```cpp
// Check:
- WiFi credentials correct?
- 2.4GHz network (ESP32 doesn't support 5GHz)
- Strong signal?
- Serial Monitor shows error message?
```

### RFID not reading
```cpp
// Check:
- Wiring correct (especially SDA/SCK/MOSI/MISO)?
- 3.3V power (NOT 5V - will damage RC522)
- Card is ISO14443A (13.56 MHz)
- RC522 version shows in Serial Monitor?
```

### Relay not switching
```cpp
// Check:
- Relay module has external 5V power?
- GPIO pin correct?
- Relay is Active LOW (most common)
- Test with digitalWrite(pin, LOW) to turn ON
- Relay LED lights up?
```

### MQTT connection fails
```
// Check:
- HiveMQ credentials correct?
- Port 8883 (TLS)
- Firewall blocking?
- Next.js console shows MQTT logs?
```

### Database errors
```bash
# Check:
- DATABASE_URL format correct?
- Neon project running?
- Try: npm run db:studio (opens database browser)
```

### Team permissions not working
```typescript
// Check middleware.ts:
- JWT token being set correctly?
- x-user-id and x-user-role headers present?
- Member's teamId matches device's teamId?
```

---

## 📊 Verification Commands

### Check Database
```bash
npm run db:studio
# Opens Drizzle Studio at http://localhost:4983
```

### Check MQTT Messages
```bash
# Install MQTT CLI tool
npm install -g mqtt

# Subscribe to all lab topics
mqtt sub -h xxxxx.hivemq.cloud -p 8883 -u username -P password -t 'lab/#' --insecure
```

### Check API Health
```bash
curl http://localhost:3000/api/health
curl http://localhost:3000/api/rfid-scan
```

---

## 🚀 Next Steps After MVP

1. **Dashboard UI** - Build React components for visualization
2. **Mobile App** - PWA for members to check lab status
3. **Analytics** - Usage patterns, peak hours, team comparisons
4. **Notifications** - Email/SMS alerts for events
5. **Production Deploy** - Vercel/Railway with proper monitoring
6. **Security Hardening** - Rate limiting, audit logs, RBAC
7. **Hardware Enclosures** - 3D print cases for ESP32s

---

## 📞 Help Resources

- **Drizzle ORM:** https://orm.drizzle.team/docs
- **Next.js:** https://nextjs.org/docs
- **ESP32:** https://docs.espressif.com
- **RC522:** https://github.com/miguelbalboa/rfid
- **MQTT:** https://mqtt.org/getting-started

---

## ✅ Final Checklist

Before declaring success, verify:

- [ ] All hardware powered and connected
- [ ] ESP32s showing "✅ System Ready" in Serial Monitors
- [ ] Next.js server running without errors
- [ ] Database has data (check with `npm run db:studio`)
- [ ] RFID scan triggers entry/exit correctly
- [ ] Team devices turn on/off automatically
- [ ] Manual switches override automation
- [ ] Admin can control all devices
- [ ] Members restricted to their team's devices
- [ ] Database logs all actions correctly

**🎊 