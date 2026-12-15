const { test, expect } = require('@playwright/test');

async function admin(page) {
  const claims = Buffer.from(JSON.stringify({ roles: ['ROLE_ADMIN'] })).toString('base64url');
  await page.addInitScript(token => {
    localStorage.setItem('isAuthenticated', 'true');
    localStorage.setItem('token', token);
  }, 'eyJhbGciOiJ0ZXN0In0.' + claims + '.fixture');
}

test('device administration explains a load error, retries and presents a useful empty state', async ({ page }) => {
  await admin(page);
  let failed = false;
  await page.route(/\/api\/devices(?:\?.*)?$/, route => {
    if (failed) return route.fulfill({ json: [] });
    failed = true;
    return route.fulfill({ status: 500, json: {} });
  });
  await page.route(/\/api\/device_options(?:\?.*)?$/, route => route.fulfill({ json: [] }));
  await page.goto('/admin/devices');
  await expect(page.getByRole('alert')).toContainText('konnte nicht geladen werden');
  await page.getByRole('button', { name: 'Erneut versuchen' }).click();
  await expect(page.getByRole('status')).toContainText('Noch keine Geräte angelegt');
});

test('contacts have labelled fields and an actionable German empty state', async ({ page }) => {
  await admin(page);
  await page.route(/\/api\/contacts(?:\?.*)?$/, route => route.fulfill({ json: [] }));
  await page.goto('/admin/contacts');
  await expect(page.getByRole('heading', { name: 'Kontakte' })).toBeVisible();
  await expect(page.getByLabel('Vorname')).toBeVisible();
  await expect(page.getByLabel('Nachname')).toBeVisible();
  await expect(page.getByLabel('E-Mail-Adresse')).toBeVisible();
  await expect(page.getByRole('status')).toContainText('Noch keine Kontakte angelegt');
});
