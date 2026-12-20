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
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
  // If navbar shows "Login" or "Sign In" (since SPA defaults to Home when client route isn't mapped), click it
  const hasPortalTab = await page.getByRole('button', { name: /Citizen/i }).first().isVisible().catch(() => false);
  if (!hasPortalTab) {
    const loginNav = page.locator('nav button, header button, button').filter({ hasText: /Login|Sign In/i }).first();
    if (await loginNav.isVisible().catch(() => false)) {
      await loginNav.click();
    }
  }
  await expect(page.getByRole('button', { name: /Dept\/Worker/i })).toBeVisible({ timeout: 15000 });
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

    for (const tabName of [/Citizen/i, /Dept\/Worker/i, /Admin/i]) {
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

      // Verify logged-in role card appears on Login page
      await expect(page.getByText(user.expectedRole, { exact: false })).toBeVisible({ timeout: 25000 });

      // Navigate to Dashboard via the logged-in view button if still visible
      const dashBtn = page.getByRole('button', { name: /Go to Dashboard/i });
      if (await dashBtn.isVisible().catch(() => false)) {
        await dashBtn.click();
        await page.waitForTimeout(1500);
      }

      // Sign out cleanly
      const signOutBtn = page.getByRole('button', { name: /Sign Out|Logout|Log Out/i }).first();
      await expect(signOutBtn).toBeVisible({ timeout: 15000 });
      await signOutBtn.click();
      await page.waitForTimeout(1000);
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
