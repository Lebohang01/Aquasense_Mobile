# Contributing to AquaSense UJ

Thank you for helping improve **AquaSense UJ**, a student-built IoT water quality monitoring platform for the University of Johannesburg benchmarked against **SANS 241:2015**.

## Code of Conduct

Be constructive, respectful, and collaborative in all issues, pull requests, and discussions. Never commit sensitive credentials, personal student data, or unverified safety claims.

## Ways to Contribute

- **Mobile App (React Native 0.81.5 + Expo SDK 54, Vanilla JS):** UI improvements, offline caching, accessibility, Jest unit tests.
- **AI Layer (Groq API):** Prompt refinement, migrating client-side Groq calls to a Supabase Edge Function proxy.
- **Cloud Backend (Supabase):** PostgreSQL migrations, Row-Level Security (RLS) refinements, Deno Edge Functions.
- **Hardware & Firmware (ESP32 Arduino C/C++):** Sensor calibration routines, power optimisation, OTA update stability.
- **Documentation & QA:** Calibration guides, bug reports, and test coverage.

## Local Development Setup

### Prerequisites
- Node.js (LTS) & npm
- Expo CLI (`npx expo`)
- Git
- Supabase CLI (for backend/Edge Function changes)
- Arduino IDE with ESP32 board package (for firmware changes)

### Environment Variables
Copy `.env.example` to `.env` in the project root and populate your credentials:
```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
EXPO_PUBLIC_GROQ_API_KEY=your-groq-api-key
EXPO_PUBLIC_GOOGLE_MAPS_API_KEY=your-google-maps-key
```
> **Security Rule:** Never commit `.env` files, `service_role` keys, Google Maps keys, or Wi-Fi passwords.

### Running Locally
```bash
npm install
npx expo start
```

## Git Workflow & Commit Conventions

1. Fork or branch from `main` using descriptive branch names:
   - `feat/<short-description>`
   - `fix/<short-description>`
   - `docs/<short-description>`
2. Follow **Conventional Commits**:
   - `feat: add 7-day turbidity trend chart`
   - `fix: handle null TDS reading on sensor timeout`
   - `docs: update GPIO pinout table in ARCHITECTURE.md`

## Coding Standards

- **Mobile App:** Vanilla JavaScript (ES6+), Expo Router file-based conventions under `app/`, reusable logic isolated in `app/hooks/` and `app/utils/`.
- **Database:** Every new PostgreSQL table **must** enable Row-Level Security (RLS) with explicit `SELECT` vs. admin policies.
- **Firmware:** Document any GPIO pin changes in `docs/ARCHITECTURE.md` and preserve the 30-sample median filter for analog stability.

## Pull Request Checklist

- [ ] Code runs cleanly on Expo Go / Android without console errors.
- [ ] No `.env` files or API secrets are included in the diff.
- [ ] `docs/ARCHITECTURE.md` is updated if schema, Edge Functions, or GPIO pins changed.
- [ ] Clear PR description explaining *what* changed and *how* it was tested.
