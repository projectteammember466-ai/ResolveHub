import { test, expect } from '@playwright/test';
import {
  API_URL,
  DEMO_USERS,
  getFirebaseWebApiKey,
  waitForBackendHealth,
  firebaseSignIn
} from './helpers.js';

let firebaseApiKey;
let citizenToken;

test.describe('ResolveHub Read-Only API & Auth Verification', () => {
  test.beforeAll(async ({ request }) => {
    firebaseApiKey = await getFirebaseWebApiKey();
    await waitForBackendHealth(request, 90000);
  });

  test('health endpoints (/health, /api/health, /api/health/deep) return 200', async ({ request }) => {
    for (const ep of ['/health', '/api/health', '/api/health/deep']) {
      const res = await request.get(`${API_URL}${ep}`);
      expect(res.status(), `GET ${ep}`).toBe(200);
      const body = await res.json();
      expect(body.status).toBe('healthy');
    }
  });

  test('GET /api/complaints without token returns 401', async ({ request }) => {
    const res = await request.get(`${API_URL}/api/complaints`);
    expect(res.status()).toBe(401);
  });

  test('wrong password is rejected by Firebase Auth REST API', async ({ request }) => {
    const res = await firebaseSignIn(
      request,
      firebaseApiKey,
      DEMO_USERS.citizen.email,
      'DefinitelyWrongPassword!999'
    );
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.error?.message).toBeTruthy();
  });

  for (const [key, user] of Object.entries(DEMO_USERS)) {
    test(`role "${key}" (${user.expectedRole}): sign-in, /api/auth/me, and /api/complaints return 200`, async ({ request }) => {
      const signRes = await firebaseSignIn(request, firebaseApiKey, user.email, user.password);
      expect(signRes.status(), `Firebase signIn for ${key}`).toBe(200);
      const signBody = await signRes.json();
      expect(signBody.idToken).toBeTruthy();

      const headers = { Authorization: `Bearer ${signBody.idToken}` };
      if (key === 'citizen') citizenToken = signBody.idToken;

      const meRes = await request.get(`${API_URL}/api/auth/me`, { headers });
      expect(meRes.status(), `GET /api/auth/me for ${key}`).toBe(200);
      const meBody = await meRes.json();
      expect(meBody.role).toBe(user.expectedRole);

      const compRes = await request.get(`${API_URL}/api/complaints`, { headers });
      expect(compRes.status(), `GET /api/complaints for ${key}`).toBe(200);
      const comps = await compRes.json();
      expect(Array.isArray(comps)).toBe(true);
    });
  }

  test('role restriction: Citizen calling Admin-only GET /api/users returns 403', async ({ request }) => {
    if (!citizenToken) {
      const signRes = await firebaseSignIn(request, firebaseApiKey, DEMO_USERS.citizen.email, DEMO_USERS.citizen.password);
      citizenToken = (await signRes.json()).idToken;
    }
    const res = await request.get(`${API_URL}/api/users`, {
      headers: { Authorization: `Bearer ${citizenToken}` }
    });
    expect(res.status()).toBe(403);
  });

  test('role restriction: Citizen calling Officer/Admin GET /api/audit-logs returns 403', async ({ request }) => {
    if (!citizenToken) {
      const signRes = await firebaseSignIn(request, firebaseApiKey, DEMO_USERS.citizen.email, DEMO_USERS.citizen.password);
      citizenToken = (await signRes.json()).idToken;
    }
    const res = await request.get(`${API_URL}/api/audit-logs`, {
      headers: { Authorization: `Bearer ${citizenToken}` }
    });
    expect(res.status()).toBe(403);
  });
});
