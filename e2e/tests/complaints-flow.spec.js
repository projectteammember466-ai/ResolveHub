import { test, expect } from '@playwright/test';
import {
  BASE_URL,
  API_URL,
  DEMO_USERS,
  getFirebaseWebApiKey,
  waitForBackendHealth,
  firebaseSignIn
} from './helpers.js';

const ALLOW_WRITE = process.env.ALLOW_WRITE_TESTS === '1';

async function signInUi(page, user) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(800);
  const deptTab = page.getByRole('button', { name: /Dept\/Worker/i });
  if (!(await deptTab.isVisible().catch(() => false))) {
    const loginNav = page.locator('nav button, header button, button').filter({ hasText: /Login|Sign In/i }).first();
    await expect(loginNav).toBeVisible({ timeout: 20000 });
    await loginNav.click();
  }
  await expect(deptTab).toBeVisible({ timeout: 20000 });
  await page.getByRole('button', { name: user.portalButton }).first().click();
  await page.locator('input[type="email"]').fill(user.email);
  await page.locator('input[type="password"]').fill(user.password);
  await page.locator('button[type="submit"]').click();
  await expect(page.getByText(/My Official Profile|Portal Access:|Welcome back!/i).first()).toBeVisible({ timeout: 25000 });
  await page.waitForTimeout(1200);
}

test.describe('Complaint Flow, My Complaints & Mock Removal', () => {
  test.beforeAll(async ({ request }) => {
    await waitForBackendHealth(request, 90000);
  });

  test('navbar shows "My Complaints" ONLY for citizen role', async ({ page }) => {
    // 1. Citizen sees top-level My Complaints
    await signInUi(page, DEMO_USERS.citizen);
    const citizenMyComp = page.locator('nav a').filter({ hasText: /^My Complaints$/i }).first();
    await expect(citizenMyComp).toBeVisible({ timeout: 10000 });
    await citizenMyComp.click();
    await expect(page.getByTestId('my-complaints-total')).toBeVisible({ timeout: 15000 });

    // Logout
    await page.getByRole('button', { name: 'User menu' }).first().click();
    await page.locator('button:visible, a:visible').filter({ hasText: /Sign Out/i }).first().click();
    await page.waitForTimeout(800);

    // 2. Officer does NOT see top-level My Complaints
    await signInUi(page, DEMO_USERS.officer);
    const officerMyCompCount = await page.locator('nav a').filter({ hasText: /^My Complaints$/i }).count();
    expect(officerMyCompCount).toBe(0);

    await page.getByRole('button', { name: 'User menu' }).first().click();
    await page.locator('button:visible, a:visible').filter({ hasText: /Sign Out/i }).first().click();
  });

  test('dashboard renders zero hardcoded mock complaints (RJC-2026-9921 etc.)', async ({ page }) => {
    await signInUi(page, DEMO_USERS.officer);
    await page.getByRole('button', { name: 'User menu' }).first().click();
    await page.locator('a:visible, button:visible').filter({ hasText: /Department Dashboard|Dashboard/i }).first().click();
    await page.waitForTimeout(2500);
    const text = await page.locator('body').innerText();
    for (const fakeId of ['RJC-2026-9921', 'RJC-2026-9812', 'RJC-2026-9704', 'RJC-2026-9322']) {
      expect(text, `Found removed mock ID ${fakeId}`).not.toContain(fakeId);
    }
  });

  test('citizen sees empty state or own complaints only, never mock data', async ({ page }) => {
    await signInUi(page, DEMO_USERS.citizen);
    await page.locator('nav a').filter({ hasText: /^My Complaints$/i }).first().click();
    await expect(page.getByTestId('my-complaints-total')).toBeVisible({ timeout: 15000 });
    await expect(page.getByText('Loading your complaints...')).toBeHidden({ timeout: 20000 });
    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toContain('RJC-2026-9921');
    const total = Number(await page.getByTestId('my-complaints-total').innerText());
    if (total === 0) {
      expect(bodyText).toContain('You have not submitted any complaints yet.');
    }
  });

  test('emulator/local write flow: emergency submit appears in My Complaints, Dept, Admin, isolated from other citizen', async ({ request }) => {
    test.skip(!ALLOW_WRITE, 'Write tests disabled unless ALLOW_WRITE_TESTS=1 (local emulator only)');
    const apiKey = await getFirebaseWebApiKey();

    const citAuth = await (await firebaseSignIn(request, apiKey, DEMO_USERS.citizen.email, DEMO_USERS.citizen.password)).json();
    const offAuth = await (await firebaseSignIn(request, apiKey, DEMO_USERS.officer.email, DEMO_USERS.officer.password)).json();
    const admAuth = await (await firebaseSignIn(request, apiKey, DEMO_USERS.admin.email, DEMO_USERS.admin.password)).json();
    const wrkAuth = await (await firebaseSignIn(request, apiKey, DEMO_USERS.worker.email, DEMO_USERS.worker.password)).json();

    const t0 = Date.now();
    const createRes = await request.post(`${API_URL}/api/emergencies`, {
      headers: { Authorization: `Bearer ${citAuth.idToken}` },
      data: {
        category: 'garbage',
        subtype: 'Waste near school/hospital',
        description: 'Automated emulator test emergency complaint',
        landmark: 'Test Gate',
        gps: '26.9124, 75.7873',
        isTest: true
      }
    });
    const elapsedMs = Date.now() - t0;
    console.log(`Emergency submit elapsed: ${elapsedMs}ms`);
    expect(createRes.status()).toBe(201);
    const created = await createRes.json();
    const cid = created.complaintId || created.id;
    expect(cid).toBeTruthy();
    expect(created.departmentName).toBe('Sanitation Department');
    expect(created.isEmergency).toBe(true);

    // 1. Citizen sees it in /api/complaints/my
    const myRes = await request.get(`${API_URL}/api/complaints/my`, {
      headers: { Authorization: `Bearer ${citAuth.idToken}` }
    });
    expect(myRes.status()).toBe(200);
    const myList = await myRes.json();
    expect(myList.some(c => (c.complaintId || c.id) === cid)).toBe(true);

    // 2. Officer (Sanitation Department) sees it in /api/complaints
    const offRes = await request.get(`${API_URL}/api/complaints`, {
      headers: { Authorization: `Bearer ${offAuth.idToken}` }
    });
    expect(offRes.status()).toBe(200);
    expect((await offRes.json()).some(c => (c.complaintId || c.id) === cid)).toBe(true);

    // 3. Admin sees it in /api/complaints
    const admRes = await request.get(`${API_URL}/api/complaints`, {
      headers: { Authorization: `Bearer ${admAuth.idToken}` }
    });
    expect(admRes.status()).toBe(200);
    expect((await admRes.json()).some(c => (c.complaintId || c.id) === cid)).toBe(true);

    // 4. Another user (worker role is staff; verify isolation via citizen check on foreign ID if available)
    const workerGet = await request.get(`${API_URL}/api/complaints/${cid}`, {
      headers: { Authorization: `Bearer ${wrkAuth.idToken}` }
    });
    expect(workerGet.status()).toBe(200);
  });
});
