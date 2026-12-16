const { randomUUID } = require('node:crypto');
const { test, expect } = require('@playwright/test');

const origin = process.env.TRAINING_ADMIN_E2E_URL;
test.skip(!origin, 'Requires the isolated test server');
test.use({ baseURL: origin });

test('private measurements and equipment persist and an incline reaches the training journal', async ({ page }) => {
  test.setTimeout(90000);
  page.setDefaultTimeout(10000);
  const anonymous = await page.request.get('/api/training-profile');
  expect(anonymous.status()).toBe(401);
  const email = 'profile-' + randomUUID() + '@example.com';
  const password = 'Testpassphrase für isolierte Browserprüfung 123';
  const registration = await page.request.post('/api/account/register', { data: {
    firstName: 'Kai', lastName: 'Test', email,
    plainPassword: { first: password, second: password }
  } });
  expect(registration.ok(), await registration.text()).toBe(true);
  await page.goto('/login');
  await page.getByLabel('E-Mail').fill(email);
  await page.locator('[autocomplete="current-password"]').fill(password);
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);

  await page.goto('/profil?bereich=ausruestung');
  const equipment = page.getByRole('region', { name: 'Meine Ausrüstung' });
  await equipment.getByRole('button', { name: /Gerät aus dem Katalog auswählen/ }).click();
  await equipment.getByRole('searchbox').fill('Another Device');
  await expect(equipment.getByRole('button', { name: 'Another Device', exact: true })).toHaveCount(0);
  await expect(equipment.getByText('Keine Treffer', { exact: true })).toBeVisible();
  await equipment.getByRole('searchbox').fill('Laufband');
  await equipment.getByRole('button', { name: 'Laufband', exact: true }).click();
  await equipment.getByRole('button', { name: 'Ausrüstung speichern' }).click();
  await expect(page.getByText('Ausrüstung gespeichert.', { exact: true })).toBeVisible();

  const body = page.getByRole('region', { name: 'Körpermaße eintragen' });
  const measurements = body.locator('input[type="number"]');
  await expect(measurements).toHaveCount(10);
  await expect(body.getByLabel(/Körpergröße/)).toHaveCount(0);
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const dateField = await body.getByLabel('Messdatum').boundingBox();
    const weightField = await body.getByLabel('Körpergewicht (kg)', { exact: true }).boundingBox();
    expect(dateField.width).toBeGreaterThan(165);
    expect(dateField.height).toBeLessThanOrEqual(50);
    expect(weightField.height).toBeLessThanOrEqual(50);
    expect(weightField.y).toBeGreaterThan(dateField.y + dateField.height);
  }
  await body.getByRole('button', { name: 'Messanleitung' }).click();
  const help = page.getByRole('dialog', { name: 'So misst du vergleichbar' });
  await expect(help).toBeVisible();
  await expect(help).toContainText('Am Mittelpunkt zwischen Schulter und Ellbogen messen.');
  await page.keyboard.press('Escape');
  await expect(body.getByRole('button', { name: 'Messanleitung' })).toBeFocused();
  await page.setViewportSize({ width: 1440, height: 900 });
  await body.getByLabel('Messdatum').fill('2025-01-02');
  await body.getByLabel('Körpergewicht (kg)', { exact: true }).fill('81.25');
  await body.getByLabel('Oberarm links (cm)', { exact: true }).fill('32');
  await body.getByRole('button', { name: 'Körpermaße speichern' }).click();
  await expect(page.getByText('Körpermaße gespeichert.', { exact: true })).toBeVisible();
  await body.getByLabel('Messdatum').fill('2025-02-02');
  await body.getByLabel('Körpergewicht (kg)', { exact: true }).fill('79.75');
  await body.getByLabel('Oberarm links (cm)', { exact: true }).fill('34');
  await body.getByLabel('Taillenumfang (cm)', { exact: true }).fill('91');
  await body.getByRole('button', { name: 'Körpermaße speichern' }).click();
  await expect(page.getByText('Körpermaße gespeichert.', { exact: true })).toBeVisible();
  const token = await page.evaluate(() => localStorage.getItem('token'));
  const headers = { Authorization: 'Bearer ' + token, Accept: 'application/json' };
  const previous = await page.request.put('/api/training-profile/measurements/2025-01-02', {
    headers, data: { values: { weight: 81.25, upperArmLeft: 32, height: 181 } }
  });
  expect(previous.ok(), await previous.text()).toBe(true);
  await page.reload();
  await body.getByLabel('Gespeicherte Messung öffnen').selectOption('2025-01-02');
  await body.getByLabel('Oberarm links (cm)', { exact: true }).fill('33');
  await body.getByRole('button', { name: 'Körpermaße speichern' }).click();
  await expect(page.getByText('Körpermaße gespeichert.', { exact: true })).toBeVisible();
  const preserved = await (await page.request.get('/api/training-profile', { headers })).json();
  expect(preserved.records.find(record => record.date === '2025-01-02').values).toMatchObject({ height: 181, upperArmLeft: 33 });
  const invalidDate = await page.request.put('/api/training-profile/measurements/2025-02-31', {
    headers, data: { values: { weight: 78 } }
  });
  const invalidValue = await page.request.put('/api/training-profile/measurements/2025-02-03', {
    headers, data: { values: { weight: 'ca. 78 kg' } }
  });
  expect(invalidDate.status()).toBe(422);
  expect(invalidValue.status()).toBe(422);

  await page.goto('/verlauf');
  const history = page.getByRole('region', { name: 'Körpermaße im Verlauf' });
  const weight = history.getByRole('region', { name: 'Körpergewicht', exact: true });
  const upperArm = history.getByRole('region', { name: 'Oberarm links', exact: true });
  const waist = history.getByRole('region', { name: 'Taillenumfang', exact: true });
  await expect(weight).toContainText('81,25 kg');
  await expect(weight).toContainText('79,75 kg');
  await expect(weight).toContainText('-1,5 kg');
  await expect(upperArm).toContainText('33 cm');
  await expect(upperArm).toContainText('34 cm');
  await expect(upperArm).toContainText('+1 cm');
  await expect(waist).toContainText('91 cm');
  await expect(waist).toContainText('Eine zweite Messung fehlt');
  await expect(history.getByText('Körpergröße', { exact: true })).toHaveCount(0);
  await history.getByText('Zwei Messdaten auswählen', { exact: true }).click();
  await history.getByLabel('Von').selectOption('2025-01-02');
  await history.getByLabel('Bis').selectOption('2025-02-02');
  await expect(weight).toContainText('-1,5 kg');
  await expect(upperArm).toContainText('+1 cm');
  await expect(waist).toContainText('Kein Messwert für den 2.1.2025');
  await expect(waist).not.toContainText('Veränderung');
  await upperArm.getByText('Einzelne Messwerte ansehen', { exact: true }).click();
  await expect(upperArm.getByRole('row').filter({ hasText: '34 cm' })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 900 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.goto('/trainingsplaene');
  await page.getByLabel('Planname').fill('Training mit meinem Laufband');
  await page.getByRole('button', { name: 'Weiter zur Übungsauswahl' }).click();
  await page.getByRole('button', { name: 'Vorschlag verwenden' }).click();
  await page.getByText('Ausrüstung ändern', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Laufband entfernen' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Ausrüstung im Profil bearbeiten/ })).toHaveAttribute('target', '_blank');

  const catalog = await (await page.request.get('/api/training-workspace/catalog', { headers })).json();
  const exercise = catalog.find(entry => entry.name === 'Gehen am Laufband');
  const incline = exercise.deviceSettings.find(option => option.name === 'Steigung (%)');
  expect(incline.measurement.unit).toBe('%');
  const item = { ...exercise, sets: 1, duration: 900, measurement: 'cardio', reps: null, weight: 0, rest: 0 };
  const { document, revision } = await (await page.request.get('/api/training-workspace', { headers })).json();
  const plan = { id: 'walk-plan', name: 'Laufband', type: 'standard', units: [
    { id: 'walking', name: 'Gehen', days: [new Date().getDay()], items: [item] }
  ] };
  const setup = await page.request.put('/api/training-workspace', { headers, data: {
    revision, document: { ...document, programs: [plan], activeProgramId: plan.id }
  } });
  expect(setup.ok(), await setup.text()).toBe(true);
  await page.goto('/trainingsplaene?plan=walk-plan');
  await page.getByText('Vorgaben ändern', { exact: true }).click();
  const saved = page.waitForResponse(response => response.request().method() === 'PUT'
    && response.url().endsWith('/api/training-workspace')
    && response.request().postDataJSON().document.programs[0].units[0].items[0].deviceTargets?.[incline.id] === 4);
  await page.getByLabel('Laufband · Steigung (%)', { exact: true }).fill('4');
  expect((await saved).ok()).toBe(true);
  await page.reload();
  await page.getByText('Vorgaben ändern', { exact: true }).click();
  await expect(page.getByLabel('Laufband · Steigung (%)', { exact: true })).toHaveValue('4');
  await page.getByRole('button', { name: 'Training starten', exact: true }).click();
  await page.getByText('Tempo und Steigung vor dem Start', { exact: true }).click();
  await expect(page.getByLabel('Steigung (%), optional')).toHaveValue('');
  await page.getByRole('button', { name: 'Geplante Startwerte bestätigen' }).click();
  await expect(page.getByLabel('Steigung (%), optional')).toHaveValue('4');
  await page.getByText('Dauer manuell eintragen', { exact: true }).click();
  await page.getByLabel('Tatsächliche Dauer (Sekunden)').fill('900');
  await page.getByLabel('Steigung (%), optional').fill('5');
  await page.getByRole('button', { name: 'Durchgang erfassen' }).click();
  const finished = page.waitForResponse(response => response.request().method() === 'PUT'
    && response.url().endsWith('/api/training-workspace')
    && response.request().postDataJSON().document.history.length > 0);
  await page.getByRole('button', { name: 'Einheit abschließen' }).click();
  expect((await finished).ok()).toBe(true);
  await page.reload();
  const planWeight = page.getByRole('region', { name: 'Körpermaße im Verlauf' }).getByRole('region', { name: 'Körpergewicht', exact: true });
  await expect(planWeight).toContainText('79,75 kg');
  await expect(planWeight).toContainText('Seit dem Ausgangswert fehlt eine weitere Messung.');
  await expect(planWeight).not.toContainText('Veränderung');
  await page.getByText('Trainingsprotokoll', { exact: true }).click();
  await expect(page.getByRole('list', { name: 'Tempo und Steigung im Zeitverlauf' })).toContainText('5 % Steigung');
});
