# Student Academic & Code Workspace — Deployment & Architecture Guide

## 1. Project Folder Structure
```text
├── database/
│   └── schema.sql               # Standalone PostgreSQL DDL script
├── public/
│   ├── icon.svg                 # Vector app mark
│   ├── apple-touch-icon.png     # 180x180 iOS Safari touch icon
│   ├── pwa-192x192.png          # 192x192 PWA manifest icon
│   └── pwa-512x512.png          # 512x512 + maskable PWA icons
├── src/
│   ├── components/
│   │   ├── OnboardingView.tsx   # Step 1: Registration, Login, 2FA, Terms & Google SSO
│   │   ├── Sidebar.tsx          # Collapsible left workspace navigation
│   │   ├── TopBar.tsx           # Global search, storage indicator, quick actions, profile menu
│   │   ├── DashboardHome.tsx    # Step 2: Homepage (#1 Dashboard) bento overview
│   │   ├── SubjectsView.tsx     # Step 4: Phase #2 Subjects, filters, and previous activity
│   │   ├── CodeStudioView.tsx   # Step 5: Split-screen editor, live web preview, PDF/DOCX/PNG viewers & AI Analyzer
│   │   ├── FileManagerView.tsx  # Step 3: Android/Windows/macOS device bridge & full file actions
│   │   ├── SettingsView.tsx     # Step 6: Phase #3 Theme engine, 2FA, account switcher & deletion
│   │   └── Modals.tsx           # Create file, add subject, rename, properties & share modals
│   ├── db/
│   │   ├── schema.ts            # Drizzle ORM PostgreSQL schema
│   │   ├── drizzle.config.ts    # Drizzle Kit push configuration
│   │   ├── index.ts             # pg.Pool connection pool
│   │   └── queries.ts           # Type-safe queries & starter workspace seeding
│   ├── hooks/
│   │   └── usePWAInstall.ts     # Install prompt & offline connectivity indicator
│   ├── lib/
│   │   ├── api.ts               # Authenticated fetch helper
│   │   ├── crypto.ts            # AES-256-GCM encryption & 2FA helpers
│   │   ├── docxBuilder.ts       # Valid DOCX/PDF binary generators
│   │   ├── firebase.ts          # Client Firebase Auth
│   │   ├── firebase-admin.ts    # Server Firebase ID token verification
│   │   ├── gemini.ts            # Server-side @google/genai code analyzer
│   │   └── validation.ts        # Input validation, malware header scan & storage math
│   ├── middleware/
│   │   └── auth.ts              # Dual Firebase/JWT verification, CSRF origin check & rate limiter
│   ├── utils/
│   │   └── syntaxHighlight.ts   # Multi-language code tokenizer
│   ├── App.tsx                  # Root workspace orchestrator
│   └── main.tsx                 # React mount + PWA service worker registration
├── server.ts                    # Express API + Vite dev / production static server
├── vite.config.ts               # Vite + Tailwind v4 + VitePWA configuration
└── package.json
```

## 2. Environment Variables
Set the following environment variables in your hosting environment (Cloud Run, Render, Railway, or Vercel):
- `SQL_HOST` — PostgreSQL host or Cloud SQL Unix domain socket path
- `SQL_USER` — PostgreSQL read/write user
- `SQL_PASSWORD` — PostgreSQL user password
- `SQL_DB_NAME` — PostgreSQL database name
- `SQL_ADMIN_USER` / `SQL_ADMIN_PASSWORD` — Used for `drizzle-kit push` migrations
- `GEMINI_API_KEY` — Google Gemini API key for server-side `/api/ai/analyze`
- `JWT_SECRET` — Cryptographic secret for signing student session JWTs
- `FILE_ENCRYPTION_KEY` — 32-byte secret for AES-256-GCM file encryption at rest
- `APP_URL` — Public HTTPS origin URL for generated share links

## 3. Database Provisioning & Schema Push
1. Provision a PostgreSQL 15+ instance (Cloud SQL, Supabase, Neon, or Render PostgreSQL).
2. Apply `/database/schema.sql` directly via `psql`, or push the Drizzle schema:
   ```bash
   npx drizzle-kit push --config=src/db/drizzle.config.ts --force
   ```

## 4. Production Build & Hosting Deployment
1. Install dependencies:
   ```bash
   npm install
   ```
2. Build the frontend bundle and PWA service worker:
   ```bash
   npm run build
   ```
3. Start the production Express server on port `3000` (or platform `$PORT`):
   ```bash
   NODE_ENV=production npm start
   ```
4. **Render / Railway / Cloud Run**: Point the service start command to `npm start`, configure health checks on `/`, enforce HTTPS/TLS termination at the edge proxy, and enable automated daily PostgreSQL snapshots.
5. **Vercel / Netlify Split Hosting (Optional)**: Deploy `dist/` to Vercel/Netlify with `vercel.json` rewrites forwarding `/api/*` to your hosted Express backend origin.
