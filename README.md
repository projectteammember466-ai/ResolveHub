<div align="center">

# 🏛️ ResolveHub

**A civic complaint management platform that connects citizens with municipal departments to report, track, and resolve civic issues.**

[![Frontend](https://img.shields.io/badge/Frontend-Vercel-000000?logo=vercel&logoColor=white)](https://resolve-hub-pink.vercel.app)
[![Backend](https://img.shields.io/badge/Backend-Render-46E3B7?logo=render&logoColor=white)](https://resolvehub-api-01gu.onrender.com/health)
[![Database](https://img.shields.io/badge/Database-Firebase-FFCA28?logo=firebase&logoColor=black)](https://firebase.google.com/)
![React](https://img.shields.io/badge/React_19-Vite_8-61DAFB?logo=react&logoColor=black)
![Node](https://img.shields.io/badge/Node.js-Express_4-339933?logo=node.js&logoColor=white)

[🚀 Live Demo](https://resolve-hub-pink.vercel.app) · [🩺 API Health](https://resolvehub-api-01gu.onrender.com/health) · [📘 Deployment Guide](docs/DEPLOYMENT.md)

</div>

---

## 📌 Table of Contents

1. [About the Project](#-about-the-project)
2. [Key Features](#-key-features)
3. [Tech Stack](#-tech-stack)
4. [Demo Login Credentials](#-demo-login-credentials)
5. [System Architecture](#-system-architecture)
6. [Project Workflow](#-project-workflow)
7. [Firestore Data Model](#-firestore-data-model)
8. [API Reference](#-api-reference)
9. [Project Structure](#-project-structure)
10. [Getting Started (Local Setup)](#-getting-started-local-setup)
11. [Environment Variables](#-environment-variables)
12. [Deployment](#-deployment)
13. [Security](#-security)
14. [Automated Testing](#-automated-testing)
15. [Known Limitations](#-known-limitations)
16. [Roadmap](#-roadmap)
17. [Author](#-author)

---

## 📖 About the Project

**ResolveHub** (also titled *Rajasthan Civic Connect* inside the app) is a full-stack civic grievance platform built for reporting, routing, tracking, and resolving municipal issues such as garbage dumps, water supply leaks, drainage/sewerage blockages, road damage, street lights, and animal control.

**The problem:** Citizens often do not know which municipal department handles an issue and have little visibility into progress after filing a complaint. Departments receive grievances through fragmented channels without structured SLA tracking or audit trails.

**The solution:** ResolveHub centralizes the complete lifecycle of every complaint. Citizens submit complaints with location, photos, and category details; the backend automatically maps each category to the responsible department, calculates an SLA deadline, tracks status transitions in a Firestore `timeline` subcollection, and exposes role-based dashboards and PDF/Excel exports.

**Who is it for?**

| Role (`role` / `portal`) | Purpose |
|---|---|
| **Citizen** (`Citizen` / `citizen`) | Lodge complaints, save drafts, file emergency alerts, track status timelines, reopen resolved tickets, and submit feedback/ratings |
| **Field Worker** (`Worker` / `worker`) | View assigned tasks, update task availability, and upload resolution proof photos |
| **Department Officer** (`Department Officer` / `department`) | Review department/ULB complaints, assign workers, update statuses, inspect audit logs, and track SLA breaches |
| **Administrator** (`Super Admin` / `admin`) | Manage users, departments, workers, all complaints across ULBs, reports, and audit logs |

---

## ✨ Key Features

- 🔐 **Authentication (Email/Password & Google):** Sign in with Firebase Authentication (Email/Password and Google popup sign-in) alongside backend scrypt-hashed `/api/auth/login` and `/api/auth/register` endpoints.
- 📝 **Complaint Submission & Drafts:** Submit grievances with category, subcategory, district/ULB/ward details, base64 photo proof (uploaded to Firebase Storage with local-disk fallback), optional voice note field, and Leaflet map coordinates (`MapPicker`). Incomplete complaints can be saved/resumed via `complaintDrafts`.
- 🏢 **Automatic Department Routing & SLA Calculation:** `departmentMapper` routes categories to *Sanitation*, *Water*, *Electrical*, *Public Works*, *Sewerage*, *Animal Control*, or *General Municipal* departments; `slaCalculator` assigns SLA windows (Emergency: `2h`, Critical: `6h`, High: `12h`, Normal: `48h`).
- 🚨 **Emergency Reporting:** Dedicated critical-priority emergency workflow (`EMG-...` ticket IDs, `1 hour` SLA) stored in Firestore and synced to Firebase Realtime Database.
- 📊 **Status Tracking & Timeline:** Full per-complaint `timeline` subcollection tracking transitions (`Submitted`, `Assigned`, `InProgress`, `Resolved`, `Closed`, `Reopened`, `SLA_Delayed`). Citizens can reopen resolved issues or submit ratings (`1–5`) and comments that close the ticket.
- 👷 **Worker Dispatch & Resolution Proof:** Officers assign field workers to complaints; workers view assigned tasks and upload after-work photo proofs (`PUT /api/workers/complaints/:complaintId/upload-proof`).
- 📈 **Role-Based Dashboards:** Dedicated analytics endpoints for Citizen, Worker, Officer, and Admin portals.
- 📄 **PDF & Excel Report Exports:** Filterable grievance summaries logged to Firestore `reports` with downloadable PDF (`pdfkit`) and Excel (`.xlsx` via `xlsx`) exports.
- 🔔 **In-App Notifications:** Automatic notifications on complaint creation, worker assignment, and status changes, with read/unread tracking.
- 🤖 **Civic Intelligence & Chatbot:** UI chatbot (`CivicChatbot`), voice assistant (`VoiceAssistant`), and keyword-based classification/priority endpoints (`/api/ai/classify`). *(Note: `/api/ai/analyze-image` and `/api/ai/analytics` currently return simulated/static demo data.)*
- 🧾 **Audit Logging:** Request correlation IDs (`X-Request-ID`) and `/api/audit-logs` endpoints (retrieval restricted to `Admin` and `Department Officer`).
- 🛡️ **Hardened API Middleware:** Helmet security headers, strict CORS allow-list, IP rate limiting (`express-rate-limit`), Firebase Admin ID token verification, and `/health` monitoring routes.
- 📱 **Responsive Lazy-Loaded UI:** React 19 + Vite 8 + Bootstrap 5 + Leaflet maps with `React.lazy` code-splitting and skeleton loaders.

---

## 🧰 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 8, Bootstrap 5, Bootstrap Icons, Leaflet / React-Leaflet |
| Backend | Node.js (ESM), Express 4, Helmet, CORS, `express-rate-limit`, `dotenv` |
| Exports | PDFKit (`.pdf`), SheetJS `xlsx` (`.xlsx`) |
| Authentication | Firebase Authentication (Email/Password & Google provider) |
| Database | Cloud Firestore & Firebase Realtime Database (emergencies sync) |
| File Storage | Firebase Storage (with local `/uploads` fallback when unavailable) |
| Server SDK | Firebase Admin SDK 12 |
| Testing & Lint | Vitest (frontend unit tests), ESLint 10, Playwright (E2E config) |
| Hosting | Vercel (frontend), Render (backend, `singapore`, `free` plan) |
| CI/CD | GitHub Actions (`deploy-ci.yml`, `test-ci.yml`), Vercel & Render Git integrations |

---

## 🔑 Demo Login Credentials

> ⚠️ These are **dedicated non-admin demo accounts with fake data only** (marked `isDemo: true` in Firestore). Do not store real personal data under them. Reset or remove them if the repository remains public long-term.

| Role | Email | Password | Portal Tab | What you can try |
|---|---|---|---|---|
| 👤 Citizen | `citizen@rajasthan.gov.in` | `Citizen@123` | Citizen | File complaints, save drafts, track status, submit feedback |
| 🏢 Department Officer | `officer@rajasthan.gov.in` | `Officer@123` | Dept/Worker | Review ULB complaints, assign workers, update statuses |
| 👷 Field Worker | `worker@rajasthan.gov.in` | `Worker@123` | Dept/Worker | View assigned tasks and upload resolution proof |
| 🛠️ Admin | `admin@rajasthan.gov.in` | `Admin@123` | Admin | Manage users, departments, workers, and all complaints |

> **Note:** Admin also needs an access code, available on request.

**Google sign-in:** You can also sign in with Google on the live app via **Continue with Google** (creates/syncs a `Citizen` profile).

**How to try the demo**

1. Open the [live app](https://resolve-hub-pink.vercel.app).
2. The backend runs on a Render free plan and sleeps when idle, so the **first request can take up to a minute**. Please wait for it to wake up.
3. Choose the matching portal tab (**Citizen**, **Department**, or **Admin**) and sign in with one of the demo accounts above (or Google Sign-In).

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    U[User Browser] -->|HTTPS| V[Vercel<br/>React 19 + Vite 8 SPA]
    V -->|Email/Password or Google| A[Firebase Authentication]
    V -->|REST + Bearer ID token| R[Render<br/>Node.js / Express API]
    R -->|Verify ID token<br/>Admin SDK| A
    R -->|Read / write<br/>Admin SDK| F[(Cloud Firestore)]
    R -->|Emergency sync| RT[(Realtime Database)]
    R -->|Photo proof upload| S[(Firebase Storage)]
```

| Component | Hosted on | Role |
|---|---|---|
| Frontend SPA | Vercel (`frontend`) | User interface, Firebase sign-in, calls the API with the user's ID token |
| Backend API | Render (`backend`) | Business logic, token verification, routing/SLA, exports, database access |
| Auth, Firestore, RTDB, Storage | Firebase (`rajcivic-5a9c1`) | Identity, structured documents, emergency sync, and uploaded proof files |

---

## 🔄 Project Workflow

### 1. Authentication flow

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Frontend (Vercel)
    participant FA as Firebase Auth
    participant API as Backend (Render)
    participant DB as Firestore

    U->>FE: Open app and sign in (Email/Password or Google)
    FE->>FA: Authenticate
    FA-->>FE: Firebase ID token
    FE->>API: Request with Authorization Bearer ID_TOKEN
    API->>FA: Verify token (Admin SDK)
    FA-->>API: Token valid, user identity
    API->>DB: Load users/{uid} role & read/write data
    DB-->>API: Result
    API-->>FE: JSON response
    FE-->>U: Updated screen
```

### 2. Complaint lifecycle

```mermaid
flowchart TD
    A[Citizen signs in] --> B[Files a complaint<br/>title, category, location, photo]
    B --> C[Status: Submitted<br/>Auto-routed dept & SLA set]
    C --> D[Saved in Firestore + timeline event]
    D --> E[Officer assigns field worker<br/>Status: Assigned]
    E --> F[Officer/Worker updates progress<br/>Status: InProgress / SLA_Delayed]
    F --> G[Work completed with proof<br/>Status: Resolved]
    G --> H{Citizen satisfied?}
    H -- Yes --> I[Feedback submitted<br/>Status: Closed]
    H -- No --> J[Citizen reopens ticket<br/>Status: Reopened]
    J --> E
```

### 3. Step-by-step summary

1. **Sign in:** The user signs in via Firebase Authentication (Email/Password or Google) and receives an ID token.
2. **Request:** The frontend attaches `Authorization: Bearer <ID_TOKEN>` to protected API calls.
3. **Verify:** `authMiddleware` verifies the token via Firebase Admin SDK and enriches `req.user` (`role`, `portal`, `ulbName`, `district`, `ward`) from Firestore `users/{uid}`. Requests missing a valid token return `401`.
4. **Process:** Controllers enforce role visibility, auto-map categories to departments, calculate SLA deadlines, append `timeline` events, create notifications, and persist data to Firestore (plus RTDB for emergencies and Storage for photos).
5. **Respond:** The frontend renders updated views, dashboards, timelines, and downloadable reports.

---

## 🗄️ Firestore Data Model

Collections referenced in the backend and `firestore.rules`:

| Collection | Purpose |
|---|---|
| `users` | User profiles (`uid`, `email`, `fullName`, `phone`, `role`, `portal`, `district`, `ulbName`, `ward`, `status`, `isDemo`, optional scrypt `passwordHash`/`passwordSalt`) |
| `complaints` | Grievance tickets (`complaintId`, `citizenId`, `category`, `departmentId`/`departmentName`, `district`, `ulbName`, `wardNumber`, `latitude`/`longitude`, `priority`, `slaHours`, `slaDeadline`, `status`, `beforePhotos`, `afterPhotos`, `assignedWorker`, `rating`) |
| `complaints/{complaintId}/timeline` | Chronological status-transition audit trail per complaint |
| `complaintDrafts` | Per-user auto-saved complaint drafts (`docId = uid`) |
| `departments` | Department registry (falls back to 5 default departments when empty) |
| `emergencies` | Critical-priority emergency tickets (also synced to Realtime Database) |
| `feedback` | Citizen ratings (`1–5`) and comments linked by `complaintId` |
| `notifications` | User notification items with `read` / `isRead` flags |
| `reports` | Logged report generation snapshots (counts, filters, compliance rate) |
| `workers` | Referenced in `firestore.rules` (runtime worker queries currently filter `users` where `role == 'Worker'`) |
| `systemSettings` | Referenced in `firestore.rules` for admin system settings |
| `metadata` | System metadata document (e.g. `metadata/system`) |

---

## 📡 API Reference

Base URL (production): `https://resolvehub-api-01gu.onrender.com`

Versioned aliases also exist for `/api/v1/auth/*` and `/api/v1/complaints/*`.

### Health & System
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/` | Public | Plain-text API running message |
| GET | `/health` | Public | Basic liveness check |
| GET | `/api/health` | Public | API health check |
| GET | `/api/health/deep` | Public | Deep health check (uptime, memory, database status) |

### Authentication (`/api/auth` & `/api/v1/auth`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/login` | Public | Custom email/password login against Firestore `users` |
| POST | `/api/auth/register` | Public | Register a user in Firestore `users` (scrypt hash) |
| POST | `/api/auth/forgot-password-verify` | Public | Verify account details for password reset |
| POST | `/api/auth/reset-password` | Public | Update password hash in Firestore `users` |
| POST | `/api/auth/sync-user` | Bearer token | Sync Firebase user profile into Firestore `users` |
| GET | `/api/auth/me` | Bearer token | Return authenticated user's profile |

### Users (`/api/users`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/users` | Bearer token (Admin) | List all users |
| GET | `/api/users/:id` | Bearer token (Self/Admin) | Get user profile by ID |
| PUT | `/api/users/:id` | Bearer token (Self/Admin) | Update user profile fields |
| DELETE | `/api/users/:id` | Bearer token (Admin) | Delete a user profile |

### Complaints (`/api/complaints` & `/api/v1/complaints`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/complaints` | Bearer token | Create complaint (auto-maps department & SLA) |
| GET | `/api/complaints` | Bearer token | List complaints filtered by caller role |
| GET | `/api/complaints/my` | Bearer token | List only the caller's complaints |
| POST | `/api/complaints/draft` | Bearer token | Save or update user's complaint draft |
| GET | `/api/complaints/draft` | Bearer token | Fetch user's saved complaint draft |
| DELETE | `/api/complaints/draft` | Bearer token | Delete user's saved complaint draft |
| GET | `/api/complaints/:complaintId` | Bearer token | Get complaint details + `timeline` history |
| PUT | `/api/complaints/:complaintId/status` | Bearer token | Update status, remarks, and optional after-photo |
| PUT | `/api/complaints/:complaintId/assign-worker` | Bearer token | Assign field worker and set status to `Assigned` |
| PUT | `/api/complaints/:complaintId/reopen` | Bearer token | Reopen a complaint with reason/photo |
| DELETE | `/api/complaints/:complaintId` | Bearer token | Delete a complaint document |

### Emergencies (`/api/emergencies`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/emergencies` | Bearer token | Create critical emergency alert (1h SLA, RTDB sync) |
| GET | `/api/emergencies` | Bearer token | List emergency tickets |
| PUT | `/api/emergencies/:id/status` | Bearer token | Update emergency status and officer handshake |

### Departments (`/api/departments`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/departments` | Bearer token | List departments (5 default fallbacks if empty) |
| POST | `/api/departments` | Bearer token | Create department |
| PUT | `/api/departments/:id` | Bearer token | Update department |
| DELETE | `/api/departments/:id` | Bearer token | Delete department |

### Workers (`/api/workers`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/workers` | Bearer token | List active workers (3 default fallbacks if empty) |
| POST | `/api/workers` | Bearer token | Create worker profile in `users` |
| GET | `/api/workers/:id/tasks` | Bearer token | List complaints assigned to worker |
| PUT | `/api/workers/:id/status` | Bearer token | Update worker availability status |
| PUT | `/api/workers/complaints/:complaintId/upload-proof` | Bearer token | Upload resolution proof and mark status (default `Resolved`) |

### Feedback (`/api/feedback`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/feedback` | Bearer token | Submit rating/comment and transition complaint to `Closed` |
| GET | `/api/feedback/:complaintId` | Bearer token | Get feedback for a complaint |

### Notifications (`/api/notifications`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/notifications` | Bearer token | List caller's notifications (newest first) |
| POST | `/api/notifications` | Bearer token | Create notification for a user |
| PUT | `/api/notifications/:id/read` | Bearer token | Mark notification as read |

### Dashboards (`/api/dashboard`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/dashboard/citizen` | Bearer token | Citizen stats, reopened count, rating, monthly trend |
| GET | `/api/dashboard/worker` | Bearer token | Worker task counts, avg completion time, rating |
| GET | `/api/dashboard/officer` | Bearer token | ULB/department volume, SLA breaches, emergencies |
| GET | `/api/dashboard/admin` | Bearer token | System-wide users, complaints, ward & dept breakdown |

### Reports (`/api/reports`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/reports/summary` | Bearer token | Filtered compliance summary (logs snapshot in `reports`) |
| GET | `/api/reports/complaints` | Bearer token | Filtered complaint list |
| GET | `/api/reports/export/pdf` | Bearer token | Download PDF grievance report |
| GET | `/api/reports/export/excel` | Bearer token | Download Excel (`.xlsx`) grievance report |

### AI Helpers (`/api/ai`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/ai/classify` | Public | Keyword-based complaint classification & priority prediction |
| POST | `/api/ai/analyze-image` | Public | Simulated image-proof inspection response |
| GET | `/api/ai/analytics` | Public | Simulated predictive governance analytics |

### Audit Logs (`/api/audit-logs`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/audit-logs` | Bearer token (`Admin`, `Department Officer`) | Retrieve audit logs |
| POST | `/api/audit-logs` | Bearer token | Append an audit log record |

Protected endpoints return `401 Unauthorized: Missing Firebase ID token` when no token is provided.

**Quick check**

```bash
curl https://resolvehub-api-01gu.onrender.com/api/health
```

---

## 🗂️ Project Structure

```text
ResolveHub/
├── frontend/                  # React 19 + Vite 8 single-page app
│   ├── src/
│   │   ├── components/        # UI views, portals, MapPicker, CivicChatbot, VoiceAssistant, etc.
│   │   ├── App.jsx            # Main layout, Firebase auth listener, lazy routing
│   │   ├── firebase.js        # Firebase client SDK initialization
│   │   └── firestoreService.js# REST API client wrapper (VITE_API_BASE_URL)
│   ├── vercel.json            # SPA rewrite for deep links & security headers
│   ├── package.json           # dev, build, lint, preview, test, test:watch
│   └── .env.example
├── backend/                   # Node.js (ESM) + Express 4 API
│   ├── server.js              # Entry point, Helmet, CORS, rate limiters, routes
│   ├── config/                # firebaseAdmin.js, clientDb.js, localDb.js, envValidation.js
│   ├── controllers/           # auth, complaint, dashboard, department, emergency, feedback, notification, report, user, worker
│   ├── middleware/            # authMiddleware.js, roleMiddleware.js
│   ├── routes/                # 12 Express route modules (auth, users, complaints, emergencies, departments, workers, feedback, notifications, reports, dashboard, ai, audit-logs)
│   ├── services/              # aiService, auditService, complaintService, notificationService, reportService, uploadService
│   ├── utils/                 # departmentMapper, generateComplaintId, slaCalculator
│   ├── seedFirestore.js       # Optional local mock seeding script
│   ├── package.json           # start, dev, seed
│   └── .env.example
├── docs/
│   └── DEPLOYMENT.md          # Production deployment guide
├── .github/workflows/         # deploy-ci.yml, test-ci.yml
├── firebase.json              # Firebase config referencing firestore.rules
├── .firebaserc                # Default project alias (rajcivic-5a9c1)
├── firestore.rules            # Firestore security rules
├── render.yaml                # Render blueprint
├── vercel.json                # Root Vercel manifest
├── .env.example               # Combined env variable names template
└── README.md
```

---

## 🚀 Getting Started (Local Setup)

### Prerequisites

- Node.js 20 or newer and npm
- Git
- A Firebase project with **Authentication** (Email/Password and Google), **Cloud Firestore**, and **Storage** enabled
- A Firebase service-account key (Project settings → Service accounts → Generate new private key)

### 1. Clone the repository

```bash
git clone https://github.com/projectteammember466-ai/ResolveHub.git
cd ResolveHub
```

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
# Fill in FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY, FRONTEND_URL
npm run dev                 # Watch mode on http://localhost:5000 (or `npm start` for production)
```

Available backend scripts:

| Command | Action |
|---|---|
| `npm start` | Start Express API (`node server.js`) |
| `npm run dev` | Start API with file watching (`node --watch server.js`) |
| `npm run seed` | Seed sample mock data into Firestore (`node seedFirestore.js`) |

### 3. Frontend

```bash
cd frontend
npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
# Set VITE_API_BASE_URL=http://localhost:5000/api and your Firebase web config
npm run dev                 # Vite dev server at http://localhost:5173
```

Available frontend scripts:

| Command | Action |
|---|---|
| `npm run dev` | Start Vite dev server with HMR |
| `npm run build` | Build production bundle into `dist/` |
| `npm run preview` | Preview production build locally |
| `npm run lint` | Run ESLint across `frontend/` |
| `npm test` | Run Vitest unit tests (`vitest run`) |
| `npm run test:watch` | Run Vitest in watch mode |

### 4. Verify

- Open the Vite URL printed in your terminal (default `http://localhost:5173`).
- Open `http://localhost:5000/api/health` and confirm HTTP `200`.

---

## 🔧 Environment Variables

Never commit real `.env` files. Use the `.env.example` files as templates.

### Frontend (`frontend/.env`)

| Variable | Description |
|---|---|
| `VITE_API_BASE_URL` | Backend base URL ending in `/api` (e.g. `https://resolvehub-api-01gu.onrender.com/api`) |
| `VITE_FIREBASE_API_KEY` | Firebase web API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase auth domain |
| `VITE_FIREBASE_PROJECT_ID` | Firebase project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase Storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase messaging sender ID |
| `VITE_FIREBASE_APP_ID` | Firebase web app ID |
| `VITE_FIREBASE_DATABASE_URL` | Firebase Realtime Database URL |

These values are public by design (they ship in the browser bundle). Security relies on Firestore rules and server-side token verification.

### Backend (`backend/.env`)

| Variable | Description |
|---|---|
| `NODE_ENV` | `development` or `production` |
| `PORT` | Server port (Render injects this automatically; defaults to `5000` locally) |
| `AUTH_MODE` | `admin`, `proxy`, or `local` |
| `FRONTEND_URL` | Allowed frontend origin for CORS (exact match, no trailing slash) |
| `FIREBASE_PROJECT_ID` | Firebase project ID |
| `FIREBASE_CLIENT_EMAIL` | Service-account email |
| `FIREBASE_PRIVATE_KEY` | Service-account private key (**secret**) |
| `FIREBASE_STORAGE_BUCKET` | Firebase Storage bucket |
| `FIREBASE_DATABASE_URL` | Firebase Realtime Database URL |
| `FIREBASE_API_KEY` | Optional (used by client proxy fallback) |
| `FIREBASE_AUTH_DOMAIN` | Optional (used by client proxy fallback) |
| `FIREBASE_MESSAGING_SENDER_ID` | Optional (used by client proxy fallback) |
| `FIREBASE_APP_ID` | Optional (used by client proxy fallback) |
| `SESSION_SECRET` | Listed in `.env.example` template (not currently read by backend code) |

---

## ☁️ Deployment

| Service | Platform | Live Settings |
|---|---|---|
| Frontend | Vercel (`resolve-hub`) | Root directory `frontend`, framework Vite, Node `26.x`, production branch `main`, SPA rewrites via `frontend/vercel.json` |
| Backend | Render (`resolvehub-api`) | Root directory `backend`, region `singapore`, plan `free`, build `npm install`, start `npm start`, health check `/health` |
| Data & Auth | Firebase (`rajcivic-5a9c1`) | Firestore `(default)` in `nam5`, rules in `firestore.rules`, Email/Password & Google enabled, Vercel domain added to Authorized domains |

Both Vercel and Render auto-deploy on pushes to `main`. Full configuration details are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

**After changing the frontend domain**, update:
1. `FRONTEND_URL` on the Render service (CORS).
2. **Firebase Console → Authentication → Settings → Authorized domains**.

---

## 🛡️ Security

- Protected API routes verify **Firebase ID tokens** on the server with Firebase Admin SDK (`401` on missing/invalid tokens).
- **CORS allow-list:** only `localhost:5173`, `127.0.0.1:5173`, and `FRONTEND_URL` are allowed browser origins.
- **Rate limiting:** `300` requests / 15 min across `/api/` and `30` requests / 15 min across `/api/auth/`.
- **Helmet headers** enabled on Express responses (`nosniff`, `frameguard: deny`), plus security headers in `frontend/vercel.json`.
- **Firestore security rules** are maintained in `firestore.rules`.
- **No secrets in Git:** `.env*`, service-account JSON keys, private keys, `.vercel/`, and `deployment-reports/` are ignored.
- Demo accounts are marked `isDemo: true` in Firestore and must hold fake data only. No credentials or temporary hints are displayed in the UI.

Found a vulnerability? Please open a private security advisory on GitHub instead of a public issue.

---

## 🧪 Automated Testing

Automated read-only API and browser tests live in the standalone [`e2e/`](e2e/) package (using `@playwright/test` as a `devDependency` so Vercel and Render builds stay unaffected).

### Commands

```bash
cd e2e
npm install
npx playwright install chromium

npm run test:api   # Read-only API, Auth, and RBAC checks
npm run test:e2e   # Read-only Chromium browser checks
npm test           # Run full API + browser test suite
```

Target URLs default to production (`BASE_URL=https://resolve-hub-pink.vercel.app`, `API_URL=https://resolvehub-api-01gu.onrender.com`) and can be overridden with environment variables for local testing.

### Coverage

- **API tests (`e2e/tests/api.spec.js`):** Waits up to 90s for Render cold start; verifies `/health`, `/api/health`, `/api/health/deep` return `200`; verifies `/api/complaints` rejects unauthenticated requests (`401`); checks Firebase REST sign-in, `/api/auth/me` role, and `/api/complaints` (`200`) for all 4 roles; verifies wrong password rejection; verifies read-only RBAC (`403` when Citizen calls `/api/users` or `/api/audit-logs`).
- **Browser tests (`e2e/tests/app.spec.js`):** Confirms `/login` returns `200` with no Firebase or CORS console errors; verifies login tabs show none of the removed temp hints, passwords, or `Code:` values; checks wrong-password error alert; signs in via UI, confirms role/dashboard, and logs out for Citizen, Officer, and Worker (Admin UI test runs only when `ADMIN_ACCESS_CODE` is provided).

### Latest Test Run (2026-12-20)

- Frontend production build (`frontend/npm run build`): `PASS` (0 credential hints in `dist/`)
- Live API & E2E verification suite: executed after production deploy (results recorded in local `deployment-reports/TEST_REPORT.md`).

---

## ⚠️ Known Limitations

- The Render backend runs on a free plan and sleeps after inactivity; the **first request may take up to a minute**.
- `express-rate-limit` logs a `trust proxy` warning on Render because `app.set('trust proxy', 1)` is not yet set in `backend/server.js`.
- `/api/ai/analyze-image` and `/api/ai/analytics` return simulated/static data rather than calling an external ML model.
- `authRoutes.js` supports a legacy custom Firestore password flow alongside Firebase Authentication; consolidating strictly onto Firebase Auth is recommended for future hardening.
- `verify_production_smoke.mjs` references a legacy local Windows path and needs updating before running in CI.
- Changing role names requires updating both `firestore.rules` and backend controllers/middleware.

---

## 🗺️ Roadmap

- [ ] Replace simulated `/api/ai/analyze-image` and `/api/ai/analytics` with real Firestore-backed analytics / ML models
- [ ] Enable `app.set('trust proxy', 1)` in `backend/server.js` for accurate rate limiting behind Render's proxy
- [ ] Consolidate authentication strictly onto Firebase Auth and remove legacy custom password fallbacks
- [ ] Add automated Email/SMS status-change notifications
- [ ] Expand automated integration tests and update `verify_production_smoke.mjs` to use relative paths
- [ ] Add full Hindi localization across all portal views

---

## 👤 Author

**ResolveHub Project Team**
Final-year B.Tech CSE Project

- GitHub: [projectteammember466-ai/ResolveHub](https://github.com/projectteammember466-ai/ResolveHub)

---

<div align="center">

If this project helped you, please give it a ⭐

</div>
