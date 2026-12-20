import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');

export const BASE_URL = process.env.BASE_URL || 'https://resolve-hub-pink.vercel.app';
export const API_URL = process.env.API_URL || 'https://resolvehub-api-01gu.onrender.com';

export const DEMO_USERS = {
  citizen: {
    email: process.env.DEMO_CITIZEN_EMAIL || 'citizen@rajasthan.gov.in',
    password: process.env.DEMO_CITIZEN_PASSWORD || 'Citizen@123',
    expectedRole: 'Citizen',
    portalButton: /Citizen/i
  },
  officer: {
    email: process.env.DEMO_OFFICER_EMAIL || 'officer@rajasthan.gov.in',
    password: process.env.DEMO_OFFICER_PASSWORD || 'Officer@123',
    expectedRole: 'Department Officer',
    portalButton: /Dept\/Worker/i
  },
  worker: {
    email: process.env.DEMO_WORKER_EMAIL || 'worker@rajasthan.gov.in',
    password: process.env.DEMO_WORKER_PASSWORD || 'Worker@123',
    expectedRole: 'Worker',
    portalButton: /Dept\/Worker/i
  },
  admin: {
    email: process.env.DEMO_ADMIN_EMAIL || 'admin@rajasthan.gov.in',
    password: process.env.DEMO_ADMIN_PASSWORD || 'Admin@123',
    expectedRole: 'Super Admin',
    portalButton: /Admin/i
  }
};

/**
 * Resolves the Firebase Web API key from environment, local frontend/.env,
 * git-excluded deployment-reports/firebase-web-config.json, or Vercel API (never hardcoded).
 */
export async function getFirebaseWebApiKey() {
  if (process.env.FIREBASE_API_KEY) return process.env.FIREBASE_API_KEY.trim();
  if (process.env.VITE_FIREBASE_API_KEY) return process.env.VITE_FIREBASE_API_KEY.trim();

  // Check local frontend/.env
  const feEnvPath = path.join(REPO_ROOT, 'frontend', '.env');
  if (fs.existsSync(feEnvPath)) {
    const content = fs.readFileSync(feEnvPath, 'utf8');
    const m = content.match(/^\s*VITE_FIREBASE_API_KEY\s*=\s*(.+)\s*$/m);
    if (m) return m[1].trim().replace(/^["']|["']$/g, '');
  }

  // Check local git-excluded deployment report cache
  const cfgPath = path.join(REPO_ROOT, 'deployment-reports', 'firebase-web-config.json');
  if (fs.existsSync(cfgPath)) {
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    if (cfg.apiKey) return cfg.apiKey;
  }

  throw new Error(
    'Firebase Web API key not found. Set FIREBASE_API_KEY or VITE_FIREBASE_API_KEY, ' +
    'or ensure frontend/.env or deployment-reports/firebase-web-config.json exists.'
  );
}

/**
 * Waits up to 90 seconds for the backend (Render free tier cold start) to respond 200 on /health.
 */
export async function waitForBackendHealth(request, maxWaitMs = 90000) {
  const start = Date.now();
  let lastErr = null;
  while (Date.now() - start < maxWaitMs) {
    try {
      const res = await request.get(`${API_URL}/health`, { timeout: 20000 });
      if (res.status() === 200) return res;
      lastErr = new Error(`HTTP ${res.status()}`);
    } catch (e) {
      lastErr = e;
    }
    await new Promise(r => setTimeout(r, 5000));
  }
  throw new Error(`Backend ${API_URL}/health did not become healthy within ${maxWaitMs}ms: ${lastErr?.message}`);
}

export async function firebaseSignIn(request, apiKey, email, password) {
  return request.post(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`,
    {
      data: { email, password, returnSecureToken: true }
    }
  );
}
