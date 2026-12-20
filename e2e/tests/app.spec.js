import { test, expect } from '@playwright/test';
import { BASE_URL, DEMO_USERS, waitForBackendHealth } from './helpers.js';

const FORBIDDEN_TEXTS = [
  'Temp',
  'Citizen@123',
  'Officer@123',
  'Worker@123',
  'Admin@123',
  'Code:'
];

async function navigateToLogin(page) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  const deptTab = page.getByRole('button', { name: /Dept\/Worker/i });
  if (!(await deptTab.isVisible().catch(() => false))) {
    const loginNav = page.locator('nav button, header button, button').filter({ hasText: /Login|Sign In/i }).first();
    await expect(loginNav).toBeVisible({ timeout: 20000 });
    await loginNav.click();
  }
  await expect(deptTab).toBeVisible({ timeout: 20000 });
}

test.describe('ResolveHub Read-Only Browser E2E Tests', () => {
  test.beforeAll(async ({ request }) => {
    await waitForBackendHealth(request, 90000);
  });

  test('deep link /login returns 200 with no Firebase or CORS console errors', async ({ page }) => {
    const errors = [];
    page.on('console', msg => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (/CORS|Access-Control|Firebase.*Error|Failed to initialize|auth\/invalid-api-key/i.test(text)) {
          errors.push(text);
        }
      }
    });

    const response = await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);
    await page.waitForTimeout(1500);
    expect(errors, `Firebase/CORS console errors: ${errors.join(' | ')}`).toEqual([]);
  });

  test('login page contains no temporary hints, demo passwords, or "Code:" text across all portal tabs', async ({ page }) => {
    await navigateToLogin(page);

    for (const tabName of [/^🧑 Citizen$/i, /^🏢 Dept\/Worker$/i, /^🔑 Admin$/i]) {
      await page.getByRole('button', { name: tabName }).click();
      await page.waitForTimeout(300);
      const bodyText = await page.locator('body').innerText();
      for (const bad of FORBIDDEN_TEXTS) {
        expect(bodyText, `Found forbidden text "${bad}" on tab ${tabName}`).not.toContain(bad);
      }
    }
  });

  test('wrong password shows an error message', async ({ page }) => {
    await navigateToLogin(page);
    await page.getByRole('button', { name: /Citizen/i }).first().click();
    await page.locator('input[type="email"]').fill(DEMO_USERS.citizen.email);
    await page.locator('input[type="password"]').fill('WrongPassword!999');
    await page.locator('button[type="submit"]').click();

    const alert = page.locator('.alert-danger');
    await expect(alert).toBeVisible({ timeout: 20000 });
  });

  for (const roleKey of ['citizen', 'officer', 'worker']) {
    const user = DEMO_USERS[roleKey];
    test(`UI login, verify role/dashboard, and logout for ${roleKey}`, async ({ page }) => {
      await navigateToLogin(page);
      await page.getByRole('button', { name: user.portalButton }).first().click();
      await page.locator('input[type="email"]').fill(user.email);
      await page.locator('input[type="password"]').fill(user.password);
      await page.locator('button[type="submit"]').click();

      // Wait until authenticated view renders (either Profile redirect or logged-in card)
      await expect(
        page.getByText(/My Official Profile|Portal Access:|Welcome back!/i).first()
      ).toBeVisible({ timeout: 25000 });

      // Wait briefly for redirect to Profile if still on Login card
      await page.waitForTimeout(1600);

      // Verify stored authenticated user has the exact expected role
      const storedUser = await page.evaluate(() => {
        try { return JSON.parse(localStorage.getItem('rajcivic_user') || 'null'); } catch { return null; }
      });
      expect(storedUser?.email).toBe(user.email);
      expect(storedUser?.role).toBe(user.expectedRole);

      // Open User menu dropdown in Navbar -> go to Dashboard
      const userMenuBtn = page.getByRole('button', { name: 'User menu' }).first();
      await expect(userMenuBtn).toBeVisible({ timeout: 15000 });
      await userMenuBtn.click();
      await page.waitForTimeout(400);

      const dashItem = page.locator('a:visible, button:visible').filter({ hasText: /Dashboard/i }).first();
      if (await dashItem.isVisible().catch(() => false)) {
        await dashItem.click();
        await page.waitForTimeout(1500);
        await expect(userMenuBtn).toBeVisible({ timeout: 15000 });
        await userMenuBtn.click();
        await page.waitForTimeout(400);
      }

      // Sign out cleanly using the visible Sign Out control inside the open dropdown
      const signOutItem = page.locator('button:visible, a:visible').filter({ hasText: /Sign Out/i }).first();
      await expect(signOutItem).toBeVisible({ timeout: 10000 });
      await signOutItem.click();
      await page.waitForTimeout(1000);
      // Verify localStorage session cleared
      const afterLogout = await page.evaluate(() => localStorage.getItem('rajcivic_user'));
      expect(afterLogout).toBeNull();
    });
  }

  test('Admin UI login (only when ADMIN_ACCESS_CODE env var is provided)', async ({ page }) => {
    const adminAccessCode = process.env.ADMIN_ACCESS_CODE;
    test.skip(!adminAccessCode, 'NOT VERIFIED: ADMIN_ACCESS_CODE env var not provided');

    await navigateToLogin(page);
    await page.getByRole('button', { name: /Admin/i }).first().click();
    await page.locator('input[type="email"]').fill(DEMO_USERS.admin.email);
    await page.locator('input[type="password"]').fill(DEMO_USERS.admin.password);
    await page.locator('input[maxlength="6"]').fill(adminAccessCode);
    await page.locator('button[type="submit"]').click();

    await expect(page.getByText(/Super Admin/i)).toBeVisible({ timeout: 25000 });
    await page.getByRole('button', { name: /Sign Out|Logout|Log Out/i }).first().click();
  });
});
