const { test, expect } = require('@playwright/test');

async function account(page, role) {
  const claims = Buffer.from(JSON.stringify({ roles: [role] })).toString('base64url');
  await page.addInitScript(token => {
    localStorage.setItem('isAuthenticated', 'true');
    localStorage.setItem('token', token);
  }, 'eyJhbGciOiJ0ZXN0In0.' + claims + '.fixture');
  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: role === 'ROLE_ADMIN' }, revision: 1, document: {
      plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null,
      history: [], programs: [], weeklyGoal: 0
    }
  } }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [] }));
}

test('ordinary accounts keep account controls and receive a readable response for an admin address', async ({ page }) => {
  await account(page, 'ROLE_USER');
  await page.goto('/home');
  await expect(page.getByText('Verwaltung', { exact: true })).toHaveCount(0);
  await page.getByText('Konto', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Abmelden' })).toBeVisible();

  await page.goto('/admin/exercises');
  await expect(page.getByRole('heading', { name: 'Kein Zugriff' })).toBeVisible();
  await page.getByRole('link', { name: 'Zur Trainingsübersicht' }).click();
  await expect(page).toHaveURL(/\/home$/);
});

test('the admin menu keeps management and logout independently reachable', async ({ page }) => {
  await account(page, 'ROLE_ADMIN');
  await page.goto('/home');
  await page.getByText('Verwaltung', { exact: true }).click();
  await expect(page.getByRole('link', { name: 'Gespeicherte Pläne' })).toBeVisible();
  await page.getByText('Konto', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Abmelden' })).toBeVisible();
});

test('an unknown address explains the problem and offers a working return path', async ({ page }) => {
  await page.goto('/gibt-es-nicht');
  await expect(page.getByRole('heading', { name: 'Seite nicht gefunden' })).toBeVisible();
  await page.getByRole('link', { name: 'Zur Trainingsübersicht' }).click();
  await expect(page.getByRole('heading', { name: 'Deine Trainingsübersicht' })).toBeVisible();
});

test('administrators can read and open the management menu on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.addInitScript(() => {
    localStorage.setItem('isAuthenticated', 'true');
    localStorage.setItem('token', 'test.' + btoa(JSON.stringify({ roles: ['ROLE_ADMIN'] })) + '.test');
  });
  await page.goto('/home');
  const menu = page.locator('.tm-manage');
  const label = menu.getByText('Verwaltung', { exact: true });
  await expect(label).toBeVisible();
  expect((await label.boundingBox()).width).toBeGreaterThan(40);
  await label.click();
  await expect(menu.getByRole('link', { name: 'Übungen', exact: true })).toBeVisible();
  await expect(menu.getByRole('link', { name: 'Gespeicherte Pläne' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('the administration token page explains invalid credentials and supports retry', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('isAuthenticated', 'true');
    localStorage.setItem('token', 'test.' + btoa(JSON.stringify({ roles: ['ROLE_ADMIN'] })) + '.test');
  });
  let attempts = 0;
  await page.route('**/api/login_check', route => ++attempts === 1
    ? route.fulfill({ status: 401, json: {} })
    : route.fulfill({ json: { token: 'browser-test-token' } }));
  await page.goto('/authentication_token');
  await page.getByLabel('E-Mail').fill('admin@example.test');
  await page.getByLabel('Passwort').fill('test');
  await page.getByRole('button', { name: 'Token erstellen' }).click();
  await expect(page.getByRole('alert')).toContainText('konnte nicht erstellt werden');
  await page.getByRole('button', { name: 'Token erstellen' }).click();
  await expect(page.getByLabel('Zugriffstoken')).toHaveValue('browser-test-token');
});

test('API documentation keeps the page within a phone viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/api');
  await expect(page.locator('.swagger-ui .opblock').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
