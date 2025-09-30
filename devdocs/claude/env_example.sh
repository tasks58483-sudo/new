# Database (Neon)
DATABASE_URL="postgresql://user:password@ep-xxxx.neon.tech/roboticslab?sslmode=require"

# MQTT (HiveMQ Cloud)
MQTT_BROKER="xxxx.hivemq.cloud"
MQTT_PORT="8883"
MQTT_USERNAME="your_mqtt_username"
MQTT_PASSWORD="your_mqtt_password"
MQTT_CLIENT_ID="nextjs_backend"

# Authentication
JWT_SECRET="generate_random_32_char_string_here"
ADMIN_API_KEY="generate_random_api_key_here"
SESSION_SECRET="generate_another_random_string"

# App Config
NEXT_PUBLIC_APP_URL="http://localhost:3000"
NODE_ENV="development"

# Optional: Logging
LOG_LEVEL="info"

# Optional: Rate Limiting
RATE_LIMIT_MAX_REQUESTS="100"
RATE_LIMIT_WINDOW_MS="60000"