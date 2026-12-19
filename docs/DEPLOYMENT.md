# ResolveHub Deployment Guide

## Architecture Overview

ResolveHub (Rajasthan Civic Connect) is deployed as a split frontend/backend application connected to Firebase:

- **Frontend**: React 19 + Vite 8 SPA hosted on **Vercel** (`rootDirectory: frontend`).
- **Backend**: Node.js (ESM) Express API hosted on **Render** (`rootDirectory: backend`, region `singapore`, plan `free`).
- **Database & Auth**: **Firebase** (`rajcivic-5a9c1`) — Authentication (Email/Password + Google OAuth), Cloud Firestore (`(default)`), Storage, and Realtime Database.

```text
Browser  --->  Vercel (frontend/dist SPA)
   |                |
   | (Firebase Auth)| (REST /api/* with Bearer ID token & CORS)
   v                v
Firebase        Render (backend/server.js)
                    |
                    v
             Firebase Admin SDK (Firestore, Auth)
```

## Frontend Deployment (Vercel)

- **Root directory**: `frontend`
- **Framework preset**: `Vite`
- **Install command**: `npm install`
- **Build command**: `npm run build`
- **Output directory**: `dist`
- **SPA routing**: Configured via `frontend/vercel.json` (`rewrites` fallback to `/index.html`).
- **Node version**: `20.x`

### Required Frontend Environment Variables (names only)

Set in Vercel for `production` and `preview` (browser-safe values only):

- `VITE_API_BASE_URL` (Render backend base URL including `/api`, no trailing slash)
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_DATABASE_URL`

## Backend Deployment (Render)

- **Root directory**: `backend`
- **Runtime**: `node`
- **Region**: `singapore`
- **Plan**: `free`
- **Build command**: `npm install`
- **Start command**: `npm start` (`node server.js`)
- **Health endpoints**: `GET /health`, `GET /api/health`, `GET /api/health/deep`
- **CORS**: Controlled by `FRONTEND_URL` (exact origin match, no trailing slash).

### Required Backend Environment Variables (names only)

Set in Render environment configuration (never commit values):

- `NODE_ENV`
- `PORT`
- `FRONTEND_URL`
- `AUTH_MODE`
- `FIREBASE_PROJECT_ID`
- `FIREBASE_CLIENT_EMAIL`
- `FIREBASE_PRIVATE_KEY`
- `FIREBASE_STORAGE_BUCKET`
- `FIREBASE_DATABASE_URL`

Optional / referenced in fallback proxy or template:

- `FIREBASE_API_KEY`
- `FIREBASE_AUTH_DOMAIN`
- `FIREBASE_MESSAGING_SENDER_ID`
- `FIREBASE_APP_ID`
- `SESSION_SECRET`

## Firebase Configuration

- **Project alias**: Bound in `.firebaserc` to `rajcivic-5a9c1`.
- **Rules file**: `firestore.rules` (do not overwrite existing production rules without review).
- **Authorized domains**: Include the Vercel production domain under **Firebase Console → Authentication → Settings → Authorized domains**.
- **Google OAuth**: Ensure the Vercel production domain and Firebase `authDomain` handler are allowed in Google Cloud Console OAuth credentials if using Google sign-in.

## Security Notes

- Keep all `.env*` files, service-account JSON files, tokens, and deployment reports out of Git.
- Never place Firebase Admin credentials or private keys in Vercel frontend environment variables.
