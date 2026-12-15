const { test, expect } = require('@playwright/test');

test('registration keeps the original destination and preserves input on server rejection', async ({ page }) => {
  let requests = 0;
  await page.route('**/api/account/register', route => {
    requests++;
    return requests === 1
      ? route.fulfill({ status: 422, json: { errors: { email: 'Für diese E-Mail-Adresse konnte kein Konto angelegt werden.' } } })
      : route.fulfill({ status: 201, json: { created: true } });
  });

  await page.goto('/login?redirect=%2Ftraining%3Fstart%3Dbeispiel');
  await page.getByRole('link', { name: 'Konto erstellen' }).click();
  await expect(page.getByRole('heading', { name: 'Konto erstellen' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Konto erstellen' })).toBeVisible();

  await page.getByLabel('Vorname').fill('Tina');
  await page.getByLabel('Nachname').fill('Beispiel');
  await page.getByLabel('E-Mail').fill('tina@example.com');
  await page.getByLabel('Passwort', { exact: true }).fill('Eine lange Passphrase');
  await page.getByLabel('Passwort wiederholen').fill('Eine andere Passphrase');
  await page.getByRole('button', { name: 'Konto erstellen' }).click();
  await expect(page.getByRole('alert')).toHaveText('Die beiden Passwörter stimmen nicht überein.');
  expect(requests).toBe(0);

  await page.getByLabel('Passwort wiederholen').fill('Eine lange Passphrase');
  await page.getByRole('button', { name: 'Konto erstellen' }).click();
  await expect(page.getByRole('alert')).toContainText('konnte kein Konto angelegt werden');
  await expect(page.getByLabel('E-Mail')).toHaveValue('tina@example.com');
  await page.getByRole('button', { name: 'Konto erstellen' }).click();
  await expect(page.getByRole('status')).toContainText('Dein Konto wurde erstellt');
  expect(new URL(page.url()).searchParams.get('redirect')).toBe('/training?start=beispiel');
});

test('wrong login and temporary failure leave the form usable', async ({ page }) => {
  let attempts = 0;
  await page.route('**/api/login_check', route => route.fulfill({ status: ++attempts === 1 ? 401 : 500, json: {} }));
  await page.goto('/login');
  await page.getByLabel('E-Mail').fill('tina@example.com');
  const password = page.locator('[autocomplete="current-password"]');
  await password.fill('Falsches Passwort');
  await page.getByRole('button', { name: 'Passwort anzeigen' }).click();
  await expect(password).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Passwort verbergen' }).click();
  await expect(password).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Prüfe E-Mail-Adresse und Passwort');
  await expect(page.getByLabel('E-Mail')).toHaveValue('tina@example.com');
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('vorübergehend nicht verfügbar');
});

test('password recovery handles failed delivery requests, expired links and a valid retry', async ({ page }) => {
  let requests = 0;
  await page.route('**/api/account/password/request', route => route.fulfill({ status: ++requests === 1 ? 500 : 202, json: {} }));
  await page.route('**/api/account/password/reset', route => route.request().postDataJSON().token === 'expired'
    ? route.fulfill({ status: 422, json: { invalidLink: true } })
    : route.fulfill({ status: 204 }));

  await page.goto('/login');
  await page.getByRole('link', { name: 'Passwort vergessen?' }).click();
  await page.getByLabel('E-Mail').fill('tina@example.com');
  await page.getByRole('button', { name: 'Link anfordern' }).click();
  await expect(page.getByRole('alert')).toContainText('Bitte versuche es erneut');
  await page.getByRole('button', { name: 'Link anfordern' }).click();
  await expect(page.getByRole('status')).toContainText('Wenn zu dieser Adresse ein Konto besteht');

  await page.goto('/passwort-neu#token=expired');
  await page.getByLabel('Neues Passwort', { exact: true }).fill('Eine neue Passphrase');
  await page.getByLabel('Neues Passwort wiederholen').fill('Eine neue Passphrase');
  await page.getByRole('button', { name: 'Passwort speichern' }).click();
  await expect(page.getByRole('alert')).toContainText('ungültig oder abgelaufen');
  await expect(page.getByRole('link', { name: 'Neuen Link anfordern' })).toBeVisible();

  await page.goto('/passwort-neu#token=valid');
  await page.reload();
  await page.getByLabel('Neues Passwort', { exact: true }).fill('Eine neue Passphrase');
  await page.getByLabel('Neues Passwort wiederholen').fill('Eine neue Passphrase');
  await page.getByRole('button', { name: 'Passwort speichern' }).click();
  await expect(page.getByRole('status')).toContainText('Dein Passwort wurde geändert');
  await page.getByRole('link', { name: 'Zur Anmeldung' }).click();
  await expect(page.getByRole('heading', { name: 'Anmelden' })).toBeVisible();
});
