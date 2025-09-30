# 🗂️ **Next.js App Router - Complete File Structure**

Here's the **production-ready** file structure for your Robotics Lab system:

---

## 📁 **Complete Directory Tree**

```
robotics-lab/
├── .env.local                    # 🔒 Secrets (NEVER commit)
├── .env.example                  # Template for team
├── .gitignore
├── next.config.js
├── package.json
├── tsconfig.json
├── tailwind.config.ts
├── drizzle.config.ts             # Database migrations
├── middleware.ts                 # 🔒 Auth protection
│
├── public/
│   ├── hivemq-ca.crt            # MQTT TLS certificate
│   └── sounds/
│       ├── entry.mp3            # Audio feedback
│       └── exit.mp3
│
├── src/
│   ├── app/                      # 🎯 App Router (Next.js 14+)
│   │   ├── layout.tsx           # Root layout
│   │   ├── page.tsx             # Home/landing page
│   │   ├── globals.css
│   │   │
│   │   ├── (auth)/              # 🔒 Auth routes group
│   │   │   ├── layout.tsx       # Auth-specific layout
│   │   │   ├── login/
│   │   │   │   └── page.tsx
│   │   │   └── register/
│   │   │       └── page.tsx
│   │   │
│   │   ├── (dashboard)/         # Protected routes group
│   │   │   ├── layout.tsx       # Dashboard layout (sidebar, nav)
│   │   │   ├── dashboard/
│   │   │   │   └── page.tsx     # Main admin dashboard
│   │   │   ├── members/
│   │   │   │   ├── page.tsx     # Members list
│   │   │   │   ├── [id]/
│   │   │   │   │   └── page.tsx # Member details
│   │   │   │   └── add/
│   │   │   │       └── page.tsx # Add new member
│   │   │   ├── devices/
│   │   │   │   └── page.tsx     # Device control panel
│   │   │   ├── logs/
│   │   │   │   └── page.tsx     # Activity logs
│   │   │   ├── analytics/
│   │   │   │   └── page.tsx     # Usage analytics
│   │   │   └── settings/
│   │   │       └── page.tsx     # Lab settings
│   │   │
│   │   ├── display/             # 🖥️ Public lab screen
│   │   │   └── page.tsx         # Read-only live view
│   │   │
│   │   └── api/                 # API routes
│   │       ├── auth/
│   │       │   ├── login/
│   │       │   │   └── route.ts
│   │       │   ├── logout/
│   │       │   │   └── route.ts
│   │       │   └── session/
│   │       │       └── route.ts
│   │       ├── rfid-scan/
│   │       │   └── route.ts     # 🎯 ESP32 scans here
│   │       ├── device-control/
│   │       │   └── route.ts     # Manual controls
│   │       ├── members/
│   │       │   ├── route.ts     # List/create members
│   │       │   └── [id]/
│   │       │       └── route.ts # Update/delete member
│   │       ├── sessions/
│   │       │   ├── route.ts     # Current sessions
│   │       │   └── history/
│   │       │       └── route.ts
│   │       ├── logs/
│   │       │   └── route.ts
│   │       ├── analytics/
│   │       │   └── route.ts
│   │       ├── health/
│   │       │   └── route.ts     # ESP32 heartbeat
│   │       └── webhook/
│   │           └── mqtt/
│   │               └── route.ts  # MQTT bridge
│   │
│   ├── components/              # React components
│   │   ├── ui/                  # shadcn/ui components
│   │   │   ├── button.tsx
│   │   │   ├── card.tsx
│   │   │   ├── switch.tsx
│   │   │   ├── badge.tsx
│   │   │   ├── alert.tsx
│   │   │   ├── dialog.tsx
│   │   │   ├── table.tsx
│   │   │   ├── toast.tsx
│   │   │   └── ...
│   │   │
│   │   ├── dashboard/
│   │   │   ├── Sidebar.tsx
│   │   │   ├── TopBar.tsx
│   │   │   ├── StatsCard.tsx
│   │   │   ├── OccupancyWidget.tsx
│   │   │   └── RecentActivity.tsx
│   │   │
│   │   ├── devices/
│   │   │   ├── DeviceCard.tsx
│   │   │   ├── FanControl.tsx
│   │   │   ├── LightControl.tsx
│   │   │   └── DeviceStatus.tsx
│   │   │
│   │   ├── members/
│   │   │   ├── MemberCard.tsx
│   │   │   ├── MemberTable.tsx
│   │   │   └── AddMemberForm.tsx
│   │   │
│   │   ├── analytics/
│   │   │   ├── UsageChart.tsx
│   │   │   ├── PeakHoursChart.tsx
│   │   │   └── TopMembersChart.tsx
│   │   │
│   │   └── display/
│   │       ├── LiveOccupancy.tsx
│   │       ├── CurrentMembers.tsx
│   │       └── DeviceStatusGrid.tsx
│   │
│   ├── lib/                     # Utilities
│   │   ├── db.ts               # Database connection
│   │   ├── mqtt.ts             # MQTT client singleton
│   │   ├── auth.ts             # Auth helpers
│   │   ├── utils.ts            # General utilities
│   │   ├── validations.ts      # Zod schemas
│   │   └── constants.ts        # App constants
│   │
│   ├── db/                      # Database
│   │   ├── schema.ts           # Drizzle schema
│   │   ├── migrations/         # Auto-generated
│   │   └── seed.ts             # Seed data script
│   │
│   ├── types/                   # TypeScript types
│   │   ├── index.ts
│   │   ├── api.ts
│   │   └── database.ts
│   │
│   └── hooks/                   # Custom React hooks
│       ├── useWebSocket.ts
│       ├── useMQTT.ts
│       ├── useDevices.ts
│       └── useMembers.ts
│
├── scripts/                     # Helper scripts
│   ├── generate-api-key.js
│   ├── hash-rfid-tokens.js
│   ├── setup-database.js
│   └── test-mqtt.js
│
└── docs/                        # Documentation
    ├── API.md
    ├── DEPLOYMENT.md
    └── HARDWARE-SETUP.md
```

---

## 🎯 **Key Files - Detailed Breakdown**

### **1. Root Configuration Files**

[**claude/next_config.ts**](../claude/next_config.ts)

---

### **2. Environment Variables**

[**claude/env_example.sh**](../claude/env_example.sh)

---

### **3. Authentication Middleware**

[**claude/middleware.ts**](../claude/middleware.ts)

---

### **4. Root Layout (App Router)**

[**claude/root_layout.ts**](../claude/root_layout.ts)

---

### **5. Dashboard Layout (Protected Routes)**

[**claude/dashboard_layout.ts**](../claude/dashboard_layout.ts)

---

### **6. Main Dashboard Page**

[**claude/dashboard_page.ts**](../claude/dashboard_page.ts)

---

### **7. Database Connection**

[**claude/db_connection.ts**](../claude/db_connection.ts)

---

### **8. MQTT Client Singleton**

[**claude/mqtt_client.ts**](../claude/mqtt_client.ts)

---

### **9. Custom React Hook - WebSocket**

[**claude/websocket_hook.ts**](../claude/websocket_hook.ts)

---

### **10. API Route - RFID Scan Handler (Complete)**

[**claude/rfid_scan_api.ts**](../claude/rfid_scan_api.ts)

---

### **11. API Route - Device Control**

[**claude/device_control_api.ts**](../claude/device_control_api.ts)

---

### **12. API Route - WebSocket Handler**

[**claude/websocket_api.ts**](../claude/websocket_api.ts)

---

### **13. Package.json (Complete Dependencies)**

[**claude/package_json.json**](../claude/package_json.json)

---

### **14. Drizzle Config**

[**claude/drizzle_config.ts**](../claude/drizzle_config.ts)

---

## 📚 **Additional Important Files**

### **15. Database Seed Script**

[**claude/seed_script.ts**](../claude/seed_script.ts)

---

## 🎯 **Setup Commands (Run in Order)**

```bash
# 1. Initialize project
npx create-next-app@latest robotics-lab --typescript --tailwind --app --src-dir
cd robotics-lab

# 2. Install dependencies
npm install @neondatabase/serverless drizzle-orm drizzle-kit
npm install mqtt jose zod recharts
npm install lucide-react class-variance-authority clsx tailwind-merge tailwindcss-animate
npm install @radix-ui/react-dialog @radix-ui/react-dropdown-menu @radix-ui/react-switch
npm install @radix-ui/react-label @radix-ui/react-slot @radix-ui/react-toast

# 3. Install shadcn/ui CLI
npx shadcn-ui@latest init

# 4. Add shadcn components
npx shadcn-ui@latest add button card switch badge alert dialog table toast

# 5. Setup environment variables
cp .env.example .env.local
# Edit .env.local with your credentials

# 6. Generate database migrations
npm run db:generate

# 7. Push schema to database
npm run db:push

# 8. Seed database
npm run db:seed

# 9. Run development server
npm run dev
```

---

## 🚀 **Deployment Checklist**

### **Before Going Live:**

1. **Security Hardening**

   - [ ] Change all default passwords
   - [ ] Generate strong JWT_SECRET and API keys
   - [ ] Enable HTTPS/TLS everywhere
   - [ ] Review middleware auth logic
   - [ ] Add rate limiting to all API endpoints

2. **Database**

   - [ ] Run migrations on production database
   - [ ] Set up automated backups
   - [ ] Create indexes for performance
   - [ ] Test connection pooling

3. **MQTT**

   - [ ] Configure proper TLS certificates
   - [ ] Test reconnection logic
   - [ ] Set up monitoring/alerts
   - [ ] Document topic structure

4. **Testing**

   - [ ] Test RFID scan (entry/exit)
   - [ ] Test device controls (manual override)
   - [ ] Test rate limiting
   - [ ] Test offline mode
   - [ ] Load test with multiple users

5. **Monitoring**
   - [ ] Set up error logging (Sentry/LogRocket)
   - [ ] Configure uptime monitoring
   - [ ] Create admin alerts for failures
   - [ ] Dashboard analytics

---

## 📊 **Project Structure Summary**

```
Key Directories:
├── app/
│   ├── (auth)/        → Login/Register pages
│   ├── (dashboard)/   → Protected admin pages
│   ├── display/       → Public lab screen
│   └── api/           → Backend API routes
│
├── components/
│   ├── ui/            → shadcn components
│   ├── dashboard/     → Dashboard widgets
│   ├── devices/       → Device controls
│   └── members/       → Member management
│
├── lib/
│   ├── db.ts          → Database connection
│   ├── mqtt.ts        → MQTT client
│   └── auth.ts        → Auth helpers
│
└── db/
    ├── schema.ts      → Database schema
    └── migrations/    → Migration files
```

---

## ⚡ **Next Steps**

Now that you have the complete file structure, what would you like me to create next?

1. **Complete Dashboard Components** (Sidebar, TopBar, DeviceCard, etc.)
2. **Login/Auth System** (Full JWT implementation)
3. **Lab Display Screen** (Public read-only view for mounted tablet)
4. **Members Management** (Add/edit/delete members UI)
5. **Analytics Dashboard** (Charts for usage patterns, peak hours)
6. **Mobile App** (PWA version for members)
7. **Setup Scripts** (Automated deployment scripts)

Let me know which one you want, and I'll generate the complete production-ready code! 🚀
