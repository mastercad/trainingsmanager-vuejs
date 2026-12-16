const { randomUUID } = require('node:crypto');
const { test, expect } = require('@playwright/test');

const mailbox = process.env.TRAINING_E2E_SMTP_URL;
test.skip(!mailbox || !process.env.TRAINING_E2E_URL, 'Requires an isolated application and a test mailbox');

async function recoveryLink(request, email) {
  let link;
  await expect.poll(async () => {
    const response = await request.get(mailbox + '/api/v2/search', { params: { kind: 'to', query: email } });
    if (!response.ok()) return false;
    const { items } = await response.json();
    const body = items?.[0]?.Content.Body.replace(/=\r?\n/g, '').replace(/=3D/g, '=');
    link = body?.match(/https?:[^\s]+\/passwort-neu#token=[a-f0-9.-]+(?:&redirect=[^\s]+)?/)?.[0];
    return Boolean(link);
  }).toBe(true);

  return new URL(link);
}

test('registers, recovers access and reconciles the real account between two browser sessions', async ({ browser, page, request }) => {
  const email = 'browser-' + randomUUID() + '@example.test';
  const original = 'Lange Beispiel-Passphrase 123';
  const replacement = 'Andere Beispiel-Passphrase 456';

  await page.goto('/register');
  await page.getByLabel('Vorname').fill('Tina');
  await page.getByLabel('Nachname').fill('Beispiel');
  await page.getByLabel('E-Mail').fill(email);
  await page.getByLabel('Passwort', { exact: true }).fill(original);
  await page.getByLabel('Passwort wiederholen').fill(original);
  await page.getByRole('button', { name: 'Konto erstellen' }).click();
  await expect(page.getByRole('status')).toContainText('Dein Konto wurde erstellt');

  await page.goto('/login?redirect=%2Ftraining%3Fstart%3Dbeispiel');
  await page.getByRole('link', { name: 'Passwort vergessen?' }).click();
  await page.getByLabel('E-Mail').fill(email);
  await page.getByRole('button', { name: 'Link anfordern' }).click();
  await expect(page.getByRole('status')).toContainText('Wenn zu dieser Adresse ein Konto besteht');

  const reset = await recoveryLink(request, email);
  await page.goto(reset.pathname + reset.hash);
  await page.getByLabel('Neues Passwort', { exact: true }).fill(replacement);
  await page.getByLabel('Neues Passwort wiederholen').fill(replacement);
  await page.getByRole('button', { name: 'Passwort speichern' }).click();
  await expect(page.getByRole('status')).toContainText('Dein Passwort wurde geändert');

  await page.getByRole('link', { name: 'Zur Anmeldung' }).click();
  expect(new URL(page.url()).searchParams.get('redirect')).toBe('/training?start=beispiel');
  await page.getByLabel('E-Mail').fill(email);
  const password = page.locator('[autocomplete="current-password"]');
  await password.fill(original);
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Prüfe E-Mail-Adresse und Passwort');
  await password.fill(replacement);
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(page).toHaveURL(/\/training\?start=beispiel$/);
  await expect(page.getByRole('heading', { name: 'Beispiel-Einheit ohne Geräte' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Anmelden und Training starten' })).toHaveCount(0);

  await page.goto('/training');
  await page.getByText('Name der Einheit ändern', { exact: true }).click();
  const firstDraft = page.getByLabel('Name der Einheit', { exact: true });
  const initialName = await firstDraft.inputValue();

  const otherDevice = await browser.newContext({ baseURL: new URL(page.url()).origin, viewport: { width: 390, height: 844 } });
  try {
    const mobile = await otherDevice.newPage();
    await mobile.goto('/login?redirect=%2Ftraining');
    await mobile.getByLabel('E-Mail').fill(email);
    await mobile.locator('[autocomplete="current-password"]').fill(replacement);
    await mobile.getByRole('button', { name: 'Anmelden', exact: true }).click();
    await mobile.getByText('Name der Einheit ändern', { exact: true }).click();
    const mobileDraft = mobile.getByLabel('Name der Einheit', { exact: true });
    await expect(mobileDraft).toHaveValue(initialName);

    await firstDraft.fill('Training zu Hause');
    await firstDraft.blur();
    await expect(page.getByRole('status', { name: 'Speicherstatus' })).toHaveText('Dein Trainingsstand ist im Konto gespeichert.');
    await mobileDraft.fill('Training im Verein');
    await mobileDraft.blur();
    await expect(mobile.getByRole('alert')).toContainText('anderen Gerät');
    await mobile.getByRole('button', { name: 'Änderungen vergleichen' }).click();
    const comparison = mobile.getByRole('region', { name: 'Änderungen vergleichen' });
    await expect(comparison).toContainText('Training zu Hause');
    await expect(comparison).toContainText('Training im Verein');
    await expect(comparison.getByRole('button', { name: 'Auswahl speichern' })).toBeDisabled();
    await comparison.getByRole('radio', { name: 'Meine Änderungen' }).check();
    await comparison.getByRole('button', { name: 'Auswahl speichern' }).click();
    await expect(mobile.getByRole('status', { name: 'Speicherstatus' })).toHaveText('Dein Trainingsstand ist im Konto gespeichert.');

    await page.reload();
    await page.getByText('Name der Einheit ändern', { exact: true }).click();
    await expect(firstDraft).toHaveValue('Training im Verein');
  } finally {
    await otherDevice.close();
  }
});

async function ensureStarter(request, cleanup) {
  const marker = await request.get('/__training_e2e');
  expect(marker.ok()).toBe(true);
  expect(await marker.json()).toEqual({ isolated: true });
  const starters = await request.get('/api/training-workspace/starters');
  expect(starters.ok()).toBe(true);
  if ((await starters.json()).length) return;

  const response = await request.post('/api/login_check', { data: {
    email: process.env.TRAINING_ADMIN_E2E_USER,
    password: process.env.TRAINING_ADMIN_E2E_PASSWORD
  } });
  expect(response.ok()).toBe(true);
  const headers = { Authorization: 'Bearer ' + (await response.json()).token, Accept: 'application/json' };
  const types = await request.get('/api/exercise_types?name=Eigengewicht', { headers });
  expect(types.ok()).toBe(true);
  const body = await types.json();
  let type = (body.member ?? body['hydra:member'] ?? body).find(item => item.name === 'Eigengewicht');
  const create = async (resource, data) => {
    const created = await request.post('/api/' + resource, { headers, data });
    expect(created.ok(), (await created.text()).slice(0, 1000)).toBe(true);
    const record = await created.json();
    cleanup.unshift(async () => expect((await request.delete('/api/' + resource + '/' + record.id, { headers })).ok()).toBe(true));
    return record;
  };
  type ??= await create('exercise_types', { name: 'Eigengewicht' });
  await create('exercises', {
    name: 'E2E Kniebeuge ' + randomUUID(),
    description: 'Beuge die Knie und richte dich wieder auf.',
    specialFeatures: '',
    previewPicturePath: '/images/content/static/default_image.jpg',
    movementPattern: 'knee-dominant',
    setupPosition: 'standing',
    beginnerGoal: 'strength',
    catalogSelectable: true,
    exerciseXExerciseType: [{ exerciseType: '/api/exercise_types/' + type.id }]
  });
}

test('the real reset email returns a guest workout to its newly recovered account', async ({ page, request }) => {
  test.setTimeout(90000);
  const cleanup = [];
  try {
    await ensureStarter(request, cleanup);
    const email = 'browser-guest-' + randomUUID() + '@example.test';
    const original = 'Lange Beispiel-Passphrase 123';
    const replacement = 'Andere Beispiel-Passphrase 456';

    await page.goto('/register');
    await page.getByLabel('Vorname').fill('Tom');
    await page.getByLabel('Nachname').fill('Beispiel');
    await page.getByLabel('E-Mail').fill(email);
    await page.getByLabel('Passwort', { exact: true }).fill(original);
    await page.getByLabel('Passwort wiederholen').fill(original);
    await page.getByRole('button', { name: 'Konto erstellen' }).click();
    await expect(page.getByRole('status')).toContainText('Dein Konto wurde erstellt');

    await page.goto('/training');
    await page.getByRole('button', { name: 'Beispiel ohne Konto starten' }).click();
    await page.getByRole('button', { name: 'Satz erfassen' }).click();
    const finish = page.getByRole('button', { name: 'Einheit abschließen', exact: true });
    if (await finish.isVisible()) {
      await finish.click();
    } else {
      await page.getByRole('button', { name: 'Training verwalten' }).click();
      await page.getByRole('button', { name: 'Einheit vorzeitig abschließen' }).click();
    }
    const partial = page.getByRole('button', { name: 'Unvollständig speichern' });
    if (await partial.isVisible()) await partial.click();
    await page.getByRole('link', { name: 'Im Konto speichern' }).click();
    await page.getByRole('link', { name: 'Passwort vergessen?' }).click();
    await page.getByLabel('E-Mail').fill(email);
    await page.getByRole('button', { name: 'Link anfordern' }).click();
    await expect(page.getByRole('status')).toContainText('Wenn zu dieser Adresse ein Konto besteht');

    const reset = await recoveryLink(request, email);
    await page.goto(reset.pathname + reset.hash);
    await page.getByLabel('Neues Passwort', { exact: true }).fill(replacement);
    await page.getByLabel('Neues Passwort wiederholen').fill(replacement);
    await page.getByRole('button', { name: 'Passwort speichern' }).click();
    await expect(page.getByRole('status')).toContainText('Dein Passwort wurde geändert');
    await page.getByRole('link', { name: 'Zur Anmeldung' }).click();
    await page.getByLabel('E-Mail').fill(email);
    await page.locator('[autocomplete="current-password"]').fill(replacement);
    await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
    await expect(page.getByText('Dein Beispieltraining wurde im Verlauf gespeichert.')).toBeVisible();

    await page.reload();
    await expect(page.getByRole('region', { name: 'Dein Training im Überblick' })).toContainText('Beispiel-Einheit · 1 Aufzeichnung');
  } finally {
    for (const remove of cleanup) await remove();
  }
});
