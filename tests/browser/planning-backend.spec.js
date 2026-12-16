const { randomUUID } = require('node:crypto');
const { test, expect } = require('@playwright/test');

const origin = process.env.TRAINING_ADMIN_E2E_URL;
test.skip(!origin, 'Requires the isolated test server and training catalogue');
test.use({ baseURL: origin });

async function signUp(page) {
  const marker = await page.request.get('/__training_e2e');
  expect(await marker.json()).toEqual({ isolated: true });
  const email = 'planning-' + randomUUID() + '@example.com';
  const password = 'Testpassphrase für isolierte Browserprüfung 123';
  const account = await page.request.post('/api/account/register', { data: {
    firstName: 'Kai', lastName: 'Test', email,
    plainPassword: { first: password, second: password }
  } });
  expect(account.status()).toBe(201);
  await page.goto('/login');
  await page.getByLabel('E-Mail').fill(email);
  await page.getByLabel('Passwort', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
  await page.getByRole('link', { name: 'Pläne', exact: true }).click();
}

async function beginManualPlan(page, name, split = false) {
  await page.getByLabel('Planname', { exact: true }).fill(name);
  if (split) {
    await page.getByRole('radio', { name: /Nein, andere Übungen je nach Tag/ }).check();
    await page.getByLabel('Mit welcher Vorlage möchtest du anfangen?').selectOption('upper-lower');
  }
  await page.getByRole('button', { name: 'Weiter zur Übungsauswahl', exact: true }).click();
  await page.getByRole('button', { name: 'Übungen selbst wählen' }).click();
}

async function selectExercise(unit, name) {
  await unit.getByLabel('Übung hinzufügen', { exact: true }).fill(name);
  await unit.getByRole('button', { name: name + ' hinzufügen', exact: true }).click();
}

async function readWorkspace(page) {
  const token = await page.evaluate(() => localStorage.getItem('token'));
  const response = await page.request.get('/api/training-workspace', { headers: { Authorization: 'Bearer ' + token } });
  expect(response.ok()).toBe(true);
  return (await response.json()).document;
}

test('a first mobile plan saves exercises, training day and measurable goal without leaving planning', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUp(page);
  await beginManualPlan(page, 'Mein erstes Training');
  const unit = page.locator('.tm-unit:visible');
  const area = unit.getByRole('combobox', { name: 'Was möchtest du hier trainieren?' });
  await area.selectOption('Vorderer Oberschenkel');
  await selectExercise(unit, 'Kniebeuge ohne Gewicht');
  await unit.getByRole('checkbox', { name: 'Montag' }).check();
  await page.getByRole('button', { name: 'Ziele', exact: true }).click();
  await page.getByRole('button', { name: 'Messziel einrichten' }).click();
  await page.getByLabel('Was möchtest du beobachten?').selectOption('strength');
  await page.getByLabel('Zielwert (Wdh., optional)', { exact: true }).fill('10');
  await page.getByRole('button', { name: 'Messziel speichern' }).click();
  await expect(page).toHaveURL(/\/trainingsplaene/);
  await page.getByRole('button', { name: 'Trainingswoche', exact: true }).click();
  const review = page.getByRole('region', { name: 'Woche prüfen' });
  await review.getByRole('button', { name: 'Plan aktivieren', exact: true }).click();
  await expect.poll(async () => {
    const data = await readWorkspace(page);
    return { active: data.activeProgramId === data.programs[0]?.id, target: data.performanceGoals[0]?.target };
  }).toEqual({ active: true, target: 10 });

  await page.reload();
  await expect(unit.getByRole('heading', { name: 'Kniebeuge ohne Gewicht' })).toBeVisible();
  await expect(area).toHaveValue('Vorderer Oberschenkel');
  await expect(unit.getByRole('checkbox', { name: 'Montag' })).toBeChecked();
  await page.getByText('Vorgaben ändern', { exact: true }).click();
  await unit.getByLabel('Wiederholungen', { exact: true }).fill('9');
  await expect.poll(async () => (await readWorkspace(page)).programs[0]?.units[0]?.items[0]?.reps).toBe(9);
});

test('a first split plan lets the user edit each unit separately and saves both schedules', async ({ page }) => {
  await signUp(page);
  await beginManualPlan(page, 'Mein erster Split', true);
  const unit = page.locator('.tm-unit:visible');
  await expect(unit).toHaveCount(1);
  await expect(unit.getByRole('heading', { name: 'Oberkörper' })).toBeVisible();
  await selectExercise(unit, 'Wandliegestütz');
  await unit.getByRole('checkbox', { name: 'Dienstag' }).check();

  const units = page.getByRole('navigation', { name: 'Training zum Bearbeiten auswählen' });
  await units.getByRole('button', { name: /Unterkörper/ }).click();
  await expect(unit.getByRole('heading', { name: 'Unterkörper' })).toBeVisible();
  await selectExercise(unit, 'Kniebeuge ohne Gewicht');
  await unit.getByRole('checkbox', { name: 'Donnerstag' }).check();

  await expect.poll(async () => (await readWorkspace(page)).programs[0]?.units.map(entry => ({
    name: entry.name, days: entry.days, item: entry.items[0]?.name
  }))).toEqual([
    { name: 'Oberkörper', days: [2], item: 'Wandliegestütz' },
    { name: 'Unterkörper', days: [4], item: 'Kniebeuge ohne Gewicht' }
  ]);
  await page.reload();
  await expect(units.getByRole('button', { name: /Unterkörper.*Do/ })).toBeVisible();
  await expect(unit.getByRole('heading', { name: 'Unterkörper' })).toBeVisible();
  await expect(unit.getByRole('checkbox', { name: 'Donnerstag' })).toBeChecked();
  const selectedUnit = new URL(page.url()).searchParams.get('einheit');
  expect(selectedUnit).toBeTruthy();
  await unit.getByRole('link', { name: 'Übungsbibliothek' }).click();
  await expect(page.getByRole('combobox', { name: 'Übungen hinzufügen zu' }).locator('option:checked')).toContainText('Unterkörper');
  const catalogueCard = page.locator('.tm-exercise').first();
  const addedName = await catalogueCard.locator('h3').innerText();
  await catalogueCard.getByRole('button', { name: 'Hinzufügen', exact: true }).click();
  await page.getByRole('link', { name: 'Zurück zum Trainingsplan' }).click();
  await expect(unit.getByRole('heading', { name: 'Unterkörper' })).toBeVisible();
  expect(new URL(page.url()).searchParams.get('einheit')).toBe(selectedUnit);
  await expect(unit.getByRole('heading', { name: addedName, exact: true })).toBeVisible();

  const sections = page.getByRole('navigation', { name: 'Bereich des Trainingsplans' });
  await sections.getByRole('button', { name: 'Trainingsblock', exact: true }).click();
  const block = page.getByRole('region', { name: 'Trainingsblock', exact: true });
  await block.getByRole('button', { name: 'Trainingsblock anlegen' }).click();
  await expect(unit).toHaveCount(0);
  const blockUnits = block.getByRole('navigation', { name: 'Training für diese Woche auswählen' });
  await blockUnits.getByRole('button', { name: 'Unterkörper', exact: true }).click();
  await expect(block.locator('.tm-block-unit')).toHaveCount(1);
  await expect(block.locator('.tm-block-unit')).toContainText('Unterkörper');
  await expect(block.getByLabel('Blockstart')).not.toBeVisible();
  await block.getByText('Block verwalten', { exact: true }).click();
  await expect(block.getByLabel('Blockstart')).toBeVisible();

  await sections.getByRole('button', { name: 'Wochenvorlage', exact: true }).click();
  await expect(block).toHaveCount(0);
  await expect(unit).toBeVisible();
});

test('a guided custom split saves four independently named units with their own areas and exercises', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await signUp(page);
  await page.getByLabel('Was möchtest du mit diesem Plan erreichen?').selectOption('stretch');
  await page.getByLabel('Planname', { exact: true }).fill('Mein Split mit vier Einheiten');
  await page.getByRole('radio', { name: /Nein, andere Übungen je nach Tag/ }).check();
  await expect(page.getByLabel('Mit welcher Vorlage möchtest du anfangen?')).toHaveValue('custom');
  await page.getByRole('button', { name: 'Training hinzufügen' }).click();
  await page.getByRole('button', { name: 'Training hinzufügen' }).click();
  await expect(page.getByLabel('Name für Training 4')).toBeFocused();
  const units = [
    { name: 'Brustkorb öffnen', area: 'Atemmuskulatur' },
    { name: 'Sprunggelenk und Wade', area: 'Wade' },
    { name: 'Schulter beweglich halten', area: 'Schulter' },
    { name: 'Oberarm', area: 'Oberarmstrecker' }
  ];
  for (const [index, unit] of units.entries()) {
    await page.getByLabel('Name für Training ' + (index + 1)).fill(unit.name);
    await page.getByLabel('Was willst du in Training ' + (index + 1) + ' üben?').selectOption(unit.area);
  }
  await page.getByRole('button', { name: 'Weiter zur Übungsauswahl', exact: true }).click();
  await page.getByRole('button', { name: 'Vorschlag verwenden' }).click();
  const preview = page.locator('.tm-guided-preview');
  await expect(preview.locator('section h4')).toHaveText(units.map(unit => unit.name));
  const suggested = await preview.locator('section').evaluateAll(sections => sections.map(section =>
    [...section.querySelectorAll('li > strong')].map(element => element.textContent.trim())));
  expect(suggested.every(exercises => exercises.length > 0)).toBe(true);
  await page.getByRole('button', { name: 'Plan erstellen' }).click();
  const expected = units.map(({ name, area }, index) => ({ name, area, exercises: suggested[index] }));
  await expect.poll(async () => (await readWorkspace(page)).programs[0]?.units.map(unit => ({
    name: unit.name, area: unit.trainingArea, exercises: unit.items.map(item => item.name)
  }))).toEqual(expected);
  await page.reload();
  const switcher = page.getByRole('navigation', { name: 'Training zum Bearbeiten auswählen' });
  await expect(switcher.getByRole('button')).toHaveCount(4);
  await switcher.getByRole('button', { name: /^Oberarm/ }).click();
  const active = page.locator('.tm-unit:visible');
  await expect(active.getByRole('heading', { name: 'Oberarm', exact: true })).toBeVisible();
  await expect(active.getByLabel('Was möchtest du hier trainieren?')).toHaveValue('Oberarmstrecker');
  expect(errors).toEqual([]);
});

test('a breathing-area stretching plan offers several goal-specific catalogue exercises and retains the chosen dose', async ({ page }) => {
  await signUp(page);
  await page.getByLabel('Was möchtest du mit diesem Plan erreichen?').selectOption('stretch');
  await beginManualPlan(page, 'Plan mit Rippendehnung', true);
  const unit = page.locator('.tm-unit:visible');
  await unit.getByLabel('Was möchtest du hier trainieren?').selectOption('Atemmuskulatur');

  const search = unit.getByLabel('Übung hinzufügen', { exact: true });
  await search.fill('Rippendehnung');
  await expect(unit.getByRole('button', { name: 'Seitliche Rippendehnung im Stand hinzufügen' })).toBeVisible();

  await unit.getByRole('link', { name: 'Übungsbibliothek' }).click();
  await expect(page.locator('.tm-exercise h3')).toHaveText([
    'Brustkorböffnung in Rückenlage', 'Seitliche Rippendehnung im Sitzen',
    'Seitliche Rippendehnung im Stand', 'Seitliche Rippendehnung in Seitenlage'
  ]);
  const standing = page.locator('.tm-exercise').filter({ has: page.getByRole('heading', { name: 'Seitliche Rippendehnung im Stand' }) });
  await standing.getByRole('button', { name: 'Hinzufügen', exact: true }).click();
  await page.getByRole('link', { name: 'Zurück zum Trainingsplan', exact: true }).click();
  const prescription = page.locator('.tm-unit:visible .tm-prescription');
  await expect(prescription).toContainText('je 20 Sekunden pro Seite');
  await expect(prescription).toContainText('Vorgaben passend zum Planziel übernommen');
  await expect.poll(async () => (await readWorkspace(page)).programs[0]?.units[0]?.items[0]?.duration).toBe(20);
});
