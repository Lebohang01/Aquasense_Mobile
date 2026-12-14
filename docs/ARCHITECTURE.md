# AquaSense UJ — Technical Architecture (V2)

## 1. System Overview

AquaSense UJ is a four-layer IoT platform that continuously monitors campus drinking water quality (**pH**, **TDS**, **Turbidity**, and **Temperature**) against **SANS 241:2015** standards and delivers real-time updates, AI insights, and alerts to students.

1. **Hardware Layer:** ESP32-WROOM-32 + 4 water sensors inside an IP66 waterproof enclosure (~R3,275 Phase 1 single-node budget).
2. **Firmware Layer:** Arduino C/C++ with 30-sample median filtering, temperature compensation, local SANS 241 classification, and deep sleep.
3. **Cloud Backend (Supabase):** PostgreSQL with Row-Level Security (RLS), Realtime WebSockets, Auth, and 3 Deno Edge Functions.
4. **Client & AI Layer:** React Native 0.81.5 + Expo SDK 54 (Vanilla JS) mobile app, Next.js web companion, and Groq AI integration.

## 2. End-to-End Data Flow

1. **Wake:** ESP32 wakes from deep sleep every 15 minutes (`900 * 1,000,000` µs).
2. **Read & Filter:** Samples pH, TDS, turbidity, and DS18B20 temperature (30 samples at 40 ms intervals, bubble-sort median).
3. **Local Classification:** Evaluates `SAFE` / `CAUTION` / `UNSAFE` against SANS 241:2015.
4. **Ingest:** HTTPS `POST` to Supabase REST API (`/rest/v1/readings`).
5. **Serverless Alerting:** `evaluate-reading` Edge Function fires on `INSERT`; if non-`SAFE`, inserts into `alerts`, triggering `send-push-alert` via Expo Push API within ~5 seconds.
6. **Realtime UI & AI:** Mobile and web clients receive new rows immediately via Supabase Realtime WebSockets, while the AI assistant and insight cards ground responses in live `nodes`, `readings`, and `alerts`.

## 3. Hardware & Firmware Layer (`firmware/`)

### GPIO Pinout
| Component | GPIO Pin | Interface | SANS 241 Parameter |
| :--- | :--- | :--- | :--- |
| **pH Sensor (Analog)** | `GPIO34` (`ADC1_CH6`) | Analog (0–3.3V) | pH `5.0 – 9.7` |
| **TDS Sensor (Keystudio V1.0)** | `GPIO35` (`ADC1_CH7`) | Analog (0–3.3V) | TDS `≤ 1200 mg/L` |
| **Turbidity Sensor (Analog)** | `GPIO32` (`ADC1_CH4`) | Analog (0–3.3V) | Turbidity `≤ 5 NTU` |
| **DS18B20 (Waterproof)** | `GPIO4` | OneWire Digital | Temperature (°C, TDS compensation) |

### Power Strategy
- **Indoor Nodes:** 5V USB power (continuous 15-minute cycle).
- **Outdoor Nodes (JoJo Tanks):** 5V Solar Panel + 3000mAh 18650 Li-ion battery (~10µA deep sleep, ~240mA active for ~3s; ~30 days autonomy without solar).

### Firmware Structure
- `aquasense.ino` — `setup()` lifecycle and `esp_deep_sleep()`
- `sensors.h / sensors.cpp` — 30-sample median filter & TDS temperature compensation (`compVoltage = voltage / (1.0 + 0.02 * (tempC - 25.0))`)
- `wifi_manager.h` — Campus Wi-Fi connection with timeout
- `supabase_client.h` — HTTPS `POST` payload builder
- `sans241.h` — Threshold evaluation
- `config.h` — Wi-Fi, Supabase, GPIO, and calibration constants

## 4. Supabase Cloud Backend (`backend/supabase/`)

### PostgreSQL Schema (RLS Enabled — `001_initial_schema.sql`)
All tables enforce Row-Level Security: authenticated students have `SELECT` access; admins hold `INSERT`/`UPDATE`/`DELETE` privileges.

- `nodes`: `node_id (uuid PK)`, `campus`, `location_name`, `latitude`, `longitude`, `status`, `last_seen`
- `readings`: `id (uuid PK)`, `node_id (FK)`, `ph`, `tds`, `turbidity`, `temperature`, `sans_status`, `created_at`
- `alerts`: `id (uuid PK)`, `node_id (FK)`, `reading_id (FK)`, `parameter`, `value`, `threshold`, `created_at`, `resolved_at`
- `users`: `id (uuid PK -> auth.users)`, `email`, `campus_preference`, `push_token`, `role`
- `reports`: `id (uuid PK)`, `user_id (FK)`, `node_id (FK)`, `issue_type`, `description`, `created_at`
- `readings_daily`: `id (uuid PK)`, `node_id (FK)`, `date`, `avg_ph`, `avg_tds`, `avg_turbidity`, `avg_temperature`, `min_sans_status`

### Edge Functions (Deno)
- `evaluate-reading`: Database Webhook on `readings` `INSERT`; logs alerts on threshold breaches.
- `send-push-alert`: Database Webhook on `alerts` `INSERT`; dispatches Expo Push Notifications to subscribed campus users.
- `daily-aggregation`: Scheduled via `pg_cron` at `00:00 SAST`; aggregates prior-day metrics into `readings_daily`.

## 5. Mobile App (`app/` — React Native 0.81.5 + Expo SDK 54)

- **Core Stack:** Expo SDK `~54.0.36`, React Native `0.81.5`, React `19.1.0`, Expo Router `~6.0.24` (Vanilla JS), Android package `ac.za.uj.aquasense`.
- **Auth & Security:** `app/(auth)/login.js`, `app/onboarding/index.js`, `app/terms/index.js`, plus biometric app lock (`app/lib/biometricAuth.js`, `app/components/LockScreen.js`, `expo-local-authentication`).
- **Core Tabs:** `app/(tabs)/index.js`, `map.js`, `alerts.js`, `history.js`, `community.js`, `report.js`, `settings.js`, and `app/node/[id].js`.
- **Custom Visualisations & Maps:** Custom SVG trend charts via `react-native-svg` (`app/components/LineChart.js`) and interactive campus maps via `react-native-maps` (`app/components/NodesMap.js`).
- **Community & Gamification:** `app/community/` (posts, chat, direct messages, new-post), `app/leaderboard/index.js`, `CheckInButton.js`, `VerifyReading.js`, `ImpactCard.js`.
- **Admin Suite:** `app/admin/` (`index.js`, `campuses.js`, `nodes.js`, `reports.js`, `users.js`).
- **Hooks & Utils:** `useRealtimeNode.js`, `useNodes.js`, `useAuth.js`, `useCollapsibleHeader.js`, `sans241.js`, `messaging.js`.

## 6. AI Integration Layer (Groq API)

- **AI Water Quality Assistant (`app/ai-assistant/index.js`):** Queries live `nodes`, latest 50 `readings`, and unresolved `alerts` from Supabase, passing real-time context to the Groq API so students can ask natural-language water safety questions.
- **Automated Insight Components:** `NodeAnomalyInsight.js`, `AlertSummary.js`, and `DailyReport.js` generate concise anomaly explanations, alert digests, and daily campus summaries.

## 7. Security Hardening & Deployment

- **Environment Variables:** Inject `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY`, `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, and `EXPO_PUBLIC_GROQ_API_KEY` via `.env` (never hardcode keys in `app.config.js` or `.env.example`).
- **Planned Security Upgrade:** Proxy Groq API calls through a Supabase Edge Function so the Groq key is never shipped in the client bundle.
- **Build & Deploy:** `eas.json` builds standalone Android APKs across `development`, `preview`, and `production` via `eas build --platform android`.
