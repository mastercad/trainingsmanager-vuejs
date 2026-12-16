const { createHash, randomBytes, randomUUID } = require('node:crypto');
const { test, expect } = require('@playwright/test');

const origin = process.env.TRAINING_ADMIN_E2E_URL;
test.skip(!origin, 'Requires the isolated test server');
test.use({ baseURL: origin });

test('consent returns only a one-time code and accounts can revoke the linked app individually', async ({ page }) => {
  expect(await page.request.get('/__training_e2e').then(response => response.json())).toEqual({ isolated: true });
  const email = 'connection-' + randomUUID() + '@example.com';
  const password = 'Testpassphrase für isolierte Browserprüfung 123';
  const registration = await page.request.post('/api/account/register', { data: {
    firstName: 'Kai', lastName: 'Test', email,
    plainPassword: { first: password, second: password }
  } });
  expect(registration.status()).toBe(201);

  const state = randomBytes(32).toString('hex');
  const verifier = randomBytes(32).toString('hex');
  const challenge = createHash('sha256').update(verifier).digest('hex');
  await page.route('https://kaderblick.de/trainingsmanager-verbindung?*', route => route.fulfill({ body: 'return', contentType: 'text/plain' }));
  await page.goto('/profil/kaderblick-freigabe?state=' + state + '&challenge=' + challenge + '&origin=' + encodeURIComponent('https://kaderblick.de'));
  await page.getByLabel('E-Mail').fill(email);
  await page.locator('[autocomplete="current-password"]').fill(password);
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await page.getByRole('button', { name: 'Zugriff erlauben' }).click();
  await expect(page).toHaveURL(/https:\/\/kaderblick.de\/trainingsmanager-verbindung\?/);
  const callback = new URL(page.url());
  expect(callback.searchParams.get('state')).toBe(state);
  expect(callback.searchParams.has('token')).toBe(false);
  const code = callback.searchParams.get('code');
  const issued = await page.request.post('/api/integrations/kaderblick/v1/exchange', { data: { code, verifier } });
  expect(issued.status()).toBe(201);
  expect((await page.request.post('/api/integrations/kaderblick/v1/exchange', { data: { code, verifier } })).status()).toBe(401);

  const { token } = await issued.json();
  const headers = { Authorization: 'Bearer ' + token };
  expect((await page.request.get('/api/integrations/kaderblick/v1/training', { headers })).status()).toBe(200);
  await page.goto('/profil');
  await expect(page.getByText('Kaderblick-Verbindung', { exact: false })).toBeVisible();
  await expect(page.getByText('Zuletzt verwendet', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Zugriff widerrufen' }).click();
  await expect(page.getByText('Keine aktiven App-Zugriffe.')).toBeVisible();
  expect((await page.request.get('/api/integrations/kaderblick/v1/training', { headers })).status()).toBe(401);
});
