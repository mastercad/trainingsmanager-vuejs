const { test, expect } = require('@playwright/test');

async function emptyWorkspace(page) {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: false }, revision: 1, document: {
      plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null,
      history: [], programs: [], weeklyGoal: 0
    }
  } }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [{
    id: 'catalog-12', name: 'Kniebeuge', area: 'Vorderer Oberschenkel', movement: 'knee-dominant',
    style: 'Eigengewicht', equipment: 'Ohne Geräte'
  }] }));
}

test('standard plan setup on mobile points directly to the exercises and days required for activation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await emptyWorkspace(page);
  await page.goto('/trainingsplaene');
  await expect(page.getByRole('button', { name: 'Vorschlag verwenden' })).toHaveCount(0);
  await page.getByLabel('Planname').fill('Training zu Hause');
  await page.getByRole('button', { name: 'Weiter zur Übungsauswahl', exact: true }).click();
  await expect(page.getByLabel('Planname')).toHaveCount(0);
  await page.getByRole('button', { name: 'Übungen selbst wählen' }).click();
  const setup = page.getByRole('region', { name: 'Plan einrichten' });
  await expect(setup).toContainText('Training zu Hause: Übungen hinzufügen');
  await expect(page.getByRole('button', { name: 'Plan aktivieren' })).toHaveCount(0);
  await setup.getByRole('button', { name: 'Übungen hinzufügen' }).click();
  await expect(page.getByLabel('Übung hinzufügen', { exact: true })).toBeFocused();
  await page.getByLabel('Übung hinzufügen', { exact: true }).fill('Kniebeuge');
  await page.getByRole('button', { name: 'Kniebeuge hinzufügen', exact: true }).click();

  await expect(setup).toContainText('Training zu Hause: Trainingstage wählen');
  await setup.getByRole('button', { name: 'Trainingstage wählen' }).click();
  await expect(page.getByRole('checkbox', { name: 'Montag' })).toBeFocused();
  await page.getByRole('checkbox', { name: 'Montag' }).check();
  await expect(setup).toContainText('Plan prüfen');
  const review = page.getByRole('region', { name: 'Woche prüfen' });
  await expect(review).toBeVisible();
  await expect(review.getByRole('heading', { name: 'Montag' })).toBeVisible();
  await expect(review.getByText('Kein Training geplant').first()).toBeVisible();
  await review.getByRole('button', { name: 'Plan aktivieren' }).click();
  await expect(page.getByText('Aktiver Plan', { exact: true })).toBeVisible();
});

test('split templates give the units clear names and flag two units on the same day', async ({ page }) => {
  await emptyWorkspace(page);
  await page.goto('/trainingsplaene');
  await page.getByLabel('Planname').fill('Meine Woche');
  await page.getByRole('radio', { name: /Nein, andere Übungen je nach Tag/ }).check();
  await page.getByLabel('Mit welcher Vorlage möchtest du anfangen?').selectOption('upper-lower');
  await page.getByRole('button', { name: 'Weiter zur Übungsauswahl', exact: true }).click();
  await page.getByRole('button', { name: 'Übungen selbst wählen' }).click();

  const units = page.locator('.tm-unit:visible');
  const switcher = page.getByRole('navigation', { name: 'Training zum Bearbeiten auswählen' });
  await expect(units.locator('h2')).toHaveText('Oberkörper');
  await units.getByRole('checkbox', { name: 'Montag' }).check();
  await switcher.getByRole('button', { name: /Unterkörper/ }).click();
  await expect(units.locator('h2')).toHaveText('Unterkörper');
  await units.getByRole('checkbox', { name: 'Montag' }).check();
  await expect(page.getByRole('navigation', { name: 'Bereich des Trainingsplans' })).not.toContainText('Kalender');
  await page.getByRole('link', { name: 'Kalender', exact: true }).click();
  await page.getByLabel('Angezeigter Plan').selectOption({ label: 'Meine Woche · Vorschau' });
  await expect(page.getByText('Vorschau für Meine Woche.')).toBeVisible();
  const monday = page.locator('.tm-calendar-days > li').filter({ has: page.getByRole('heading', { name: /^Montag/ }) });
  await expect(monday.getByRole('link', { name: 'Oberkörper bearbeiten' })).toBeVisible();
  await monday.getByRole('link', { name: 'Unterkörper bearbeiten' }).click();
  await expect(units.locator('h2')).toHaveText('Unterkörper');
});

test('guidance previews time and the appropriate movement before creating a plan', async ({ page }) => {
  await emptyWorkspace(page);
  await page.goto('/trainingsplaene');
  await page.getByLabel('Planname').fill('Kurze Einheit');
  await expect(page.getByLabel('Welchen Körperbereich möchtest du trainieren?')).toHaveCount(0);
  await page.getByRole('button', { name: 'Weiter zur Übungsauswahl', exact: true }).click();
  await expect(page.getByLabel('Planname')).toHaveCount(0);
  await expect(page.getByLabel('Welchen Körperbereich möchtest du trainieren?')).toHaveCount(0);
  await page.getByRole('button', { name: 'Vorschlag verwenden' }).click();
  await page.getByLabel('Welchen Körperbereich möchtest du trainieren?').selectOption('Oberkörper');
  await expect(page.locator('.tm-guided-preview').getByRole('status')).toContainText('keinen passenden Vorschlag');
  await page.getByRole('button', { name: 'Plan erstellen' }).click();
  const issue = page.getByRole('dialog', { name: 'Für „Kurze Einheit“ fehlen Übungen' });
  await expect(issue).toBeInViewport();
  await issue.getByRole('button', { name: 'Vorschlag anpassen' }).click();
  await expect(page.getByLabel('Wie lange möchtest du pro Training üben?')).toBeFocused();

  await page.getByLabel('Welchen Körperbereich möchtest du trainieren?').selectOption('Unterkörper');
  await page.getByLabel('Wie lange möchtest du pro Training üben?').selectOption('10');
  const preview = page.locator('.tm-guided-preview');
  await expect(preview).toContainText('einschließlich geplanter Pausen');
  await expect(preview).toContainText('Kniebeuge');
  await expect(preview).toContainText('Wiederholungen');
  await page.getByRole('button', { name: 'Plan erstellen' }).click();
  await expect(page.locator('.tm-prescription h3')).toHaveText('Kniebeuge');
});

test('the library uses one target for all cards and links back to the updated unit', async ({ page }) => {
  await emptyWorkspace(page);
  await page.goto('/trainingsplaene');
  await page.getByLabel('Planname').fill('Training zu Hause');
  await page.getByRole('button', { name: 'Weiter zur Übungsauswahl', exact: true }).click();
  await page.getByRole('button', { name: 'Übungen selbst wählen' }).click();
  await page.getByRole('link', { name: 'Übungsbibliothek' }).click();

  const target = page.getByRole('combobox', { name: 'Übungen hinzufügen zu' });
  await expect(target).toHaveCount(1);
  await expect(target.locator('option:checked')).toContainText('Training zu Hause');
  await expect(page.locator('.tm-exercise select')).toHaveCount(0);
  await page.locator('.tm-exercise').getByRole('button', { name: 'Hinzufügen' }).click();
  await expect(page.getByRole('status', { name: 'Letzte hinzugefügte Übung' })).toContainText('Kniebeuge');
  await page.getByRole('link', { name: 'Zurück zum Trainingsplan' }).click();
  await expect(page.locator('.tm-prescription h3')).toHaveText('Kniebeuge');
});

test('keeps the weekly template, scheduled block and goal tools in separate views', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const unit = { id: 'base-unit', name: 'Wochenvorlage', days: [1], items: [{
    id: 'catalog-12', name: 'Kniebeuge', sets: 2, reps: 6, weight: 0, rest: 60
  }] };
  const blockUnit = { ...unit, name: 'Einheit dieser Blockwoche' };
  const program = { id: 'complete-plan', name: 'Mein Plan', type: 'standard', units: [unit],
    block: { start: '2026-12-14', weeks: [{ units: [blockUnit] }, { units: [blockUnit] }] } };
  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: false }, revision: 1, document: {
      plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: program.id,
      history: [], programs: [program], weeklyGoal: 0
    }
  } }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: unit.items }));
  await page.goto('/trainingsplaene?plan=complete-plan');
  const nav = page.getByRole('navigation', { name: 'Bereich des Trainingsplans' });
  await expect(page.getByRole('region', { name: 'Trainingsblock', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Wochenvorlage', exact: true })).toHaveCount(0);
  await nav.getByRole('button', { name: 'Wochenvorlage', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Wochenvorlage', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Trainingsblock', exact: true })).toHaveCount(0);
  await page.getByLabel('Übung hinzufügen', { exact: true }).focus();
  await expect(page.locator('.tm-picker-results')).toHaveCount(0);
  await nav.getByRole('button', { name: 'Ziele', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Messziel einrichten' })).toBeVisible();
  await expect(page.getByLabel('Übung hinzufügen', { exact: true })).toHaveCount(0);
  await page.reload();
  await expect(nav.getByRole('button', { name: 'Ziele', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('one plan goal drives different exercise prescriptions and block actions stay aligned', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const exercise = (id, name, reps, goalReps) => ({
    id, name, area: 'Unterkörper', equipment: 'Ohne Geräte',
    prescriptions: {
      default: { label: 'Standard', sets: 2, reps, rest: 60 },
      'custom-control': { label: 'Bewegung sicher ausführen', sets: 3, reps: goalReps, rest: 75 }
    }
  });
  const kneeBend = exercise('catalog-21', 'Kniebeuge', 10, 4);
  const calfRaise = exercise('catalog-35', 'Wadenheben', 12, 8);
  const hipHinge = exercise('catalog-43', 'Beckenheben mit einem Bein', 12, 6);
  await emptyWorkspace(page);
  const pushUp = { ...exercise('catalog-44', 'Liegestütz an der Wand', 10, 4), area: 'Brust' };
  const walk = { ...exercise('catalog-45', 'Gehen', 10, 4), prescriptions: { default: kneeBend.prescriptions.default } };
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [kneeBend, calfRaise, hipHinge, pushUp, walk] }));
  await page.goto('/trainingsplaene');
  await page.getByLabel('Planname').fill('Training zu Hause');
  await page.getByLabel('Was möchtest du mit diesem Plan erreichen?').selectOption('custom-control');
  await page.getByRole('button', { name: 'Weiter zur Übungsauswahl', exact: true }).click();
  await page.getByRole('button', { name: 'Übungen selbst wählen' }).click();
  const area = page.getByRole('combobox', { name: 'Was möchtest du hier trainieren?' });
  await area.selectOption('Unterkörper');
  const search = page.getByLabel('Übung hinzufügen', { exact: true });
  for (const outside of [pushUp, walk]) {
    await search.fill(outside.name);
    await expect(page.getByRole('button', { name: outside.name + ' hinzufügen' })).toHaveCount(0);
    await expect(page.getByText('Keine passende Übung gefunden.', { exact: false })).toBeVisible();
  }
  await page.getByRole('checkbox', { name: 'Auch andere Übungen durchsuchen' }).check();
  await expect(page.getByRole('button', { name: walk.name + ' hinzufügen' })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Auch andere Übungen durchsuchen' }).uncheck();
  for (const candidate of [kneeBend, calfRaise]) {
    await search.fill(candidate.name);
    await page.getByRole('button', { name: candidate.name + ' hinzufügen', exact: true }).click();
  }
  const planItems = page.locator('.tm-unit .tm-prescription');
  await expect(planItems.filter({ hasText: kneeBend.name })).toContainText('je 4 Wiederholungen');
  await expect(planItems.filter({ hasText: calfRaise.name })).toContainText('je 8 Wiederholungen');
  await planItems.first().getByText('Vorgaben ändern', { exact: true }).click();
  await expect(planItems.first().getByRole('combobox')).toHaveCount(0);
  await page.getByRole('checkbox', { name: 'Montag' }).check();
  await page.getByRole('button', { name: 'Trainingsblock', exact: true }).click();
  await page.getByRole('button', { name: 'Trainingsblock anlegen', exact: true }).click();

  const block = page.getByRole('region', { name: 'Trainingsblock', exact: true });
  await expect(block.getByRole('combobox', { name: 'Was möchtest du hier trainieren?' })).toHaveValue('Unterkörper');
  const library = block.getByRole('link', { name: /Übungsbibliothek für/ });
  const blockSearch = block.getByLabel('Übung hinzufügen', { exact: true });
  const beforeOffset = (await library.boundingBox()).y - (await blockSearch.boundingBox()).y;
  await blockSearch.fill(hipHinge.name);
  await block.getByRole('button', { name: hipHinge.name + ' hinzufügen', exact: true }).click();
  await expect(block.getByRole('status')).toContainText(hipHinge.name + ' wurde hinzugefügt');
  const inputBox = await blockSearch.boundingBox();
  const after = await library.boundingBox();
  expect(Math.abs(after.y - inputBox.y)).toBeLessThan(2);
  expect(Math.abs(after.y - inputBox.y - beforeOffset)).toBeLessThan(2);
  const row = block.locator('.tm-prescription').filter({ hasText: hipHinge.name });
  await expect(row).toContainText('je 6 Wiederholungen');
  const settings = row.getByText('Vorgaben ändern', { exact: true });
  expect(await settings.evaluate(element => getComputedStyle(element).borderTopWidth)).toBe('1px');

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(library).toBeVisible();
  expect((await library.boundingBox()).y).toBeGreaterThan((await blockSearch.boundingBox()).y);
  expect((await settings.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await settings.click();
  await expect(row.getByLabel('Wiederholungen', { exact: true })).toHaveValue('6');
});

test('reducing and gaining weight produce different exercises and measurement directions', async ({ page }) => {
  await emptyWorkspace(page);
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [{
    id: 'catalog-31', name: 'Zügiges Gehen', equipment: 'Ohne Geräte', measurement: 'cardio',
    prescriptions: { 'weight-loss': { label: 'Körpergewicht reduzieren', sets: 1, duration: 1800, rest: 0 } }
  }, {
    id: 'catalog-32', name: 'Kniebeuge', equipment: 'Ohne Geräte', area: 'Vorderer Oberschenkel',
    prescriptions: { 'weight-gain': { label: 'Körpergewicht zulegen', sets: 3, reps: 10, rest: 90 } }
  }] }));
  await page.goto('/trainingsplaene');

  for (const [goal, direction, exercise, excluded] of [
    ['weight-loss', '-1', 'Zügiges Gehen', 'Kniebeuge'],
    ['weight-gain', '1', 'Kniebeuge', 'Zügiges Gehen']
  ]) {
    await page.getByLabel('Was möchtest du mit diesem Plan erreichen?').selectOption(goal);
    await page.getByLabel('Planname').fill('Mein Plan ' + goal);
    await page.getByRole('button', { name: 'Weiter zur Übungsauswahl', exact: true }).click();
    await page.getByRole('button', { name: 'Vorschlag verwenden' }).click();
    if (goal === 'weight-loss') {
      await expect(page.getByLabel('Welchen Körperbereich möchtest du trainieren?')).toHaveCount(0);
    }
    const preview = page.locator('.tm-guided-preview');
    await expect(preview).toContainText(exercise);
    await expect(preview).not.toContainText(excluded);
    await page.getByRole('button', { name: 'Plan erstellen' }).click();
    await page.getByRole('button', { name: 'Ziele', exact: true }).click();
    await page.getByRole('link', { name: 'Verlauf und Messungen zu diesem Plan' }).click();
    await page.getByRole('link', { name: 'Gewichtsverlauf einrichten' }).click();
    await expect(page.getByLabel('Was möchtest du beobachten?')).toHaveValue('weight');
    await expect(page.getByLabel('Wie soll sich dein Gewicht entwickeln?')).toHaveValue(direction);
    await page.getByRole('button', { name: 'Messziel speichern' }).click();
    await expect(page.getByText(direction === '-1' ? 'Gewicht reduzieren' : 'Gewicht zulegen', { exact: true }).last()).toBeVisible();
    if (goal === 'weight-loss') await page.getByRole('button', { name: 'Plan anlegen', exact: true }).click();
  }
});

test('existing upper-body split filters out leg exercises from search and library', async ({ page }) => {
  await emptyWorkspace(page);
  const program = { id: 'existing-split', type: 'split', name: 'Split',
    units: [{ id: 'upper', name: 'Oberkörper', days: [1], items: [] },
      { id: 'lower', name: 'Unterkörper', days: [3], items: [] }] };
  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: false }, revision: 1, document: {
      plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null,
      history: [], programs: [program], weeklyGoal: 0
    }
  } }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [
    { id: 'catalog-12', name: 'Beinbeugen liegend', area: 'Hinterer Oberschenkel', movement: 'knee-flex', equipment: 'Beinbeuger' },
    { id: 'catalog-18', name: 'Erhöhter Liegestütz', area: 'Brust', movement: 'horizontal-push', equipment: 'Flachbank' }
  ] }));
  await page.goto('/trainingsplaene?plan=existing-split');
  const unit = page.locator('.tm-unit:visible');
  await unit.getByLabel('Übung hinzufügen', { exact: true }).fill('lieg');
  await expect(unit.getByRole('button', { name: 'Erhöhter Liegestütz hinzufügen' })).toBeVisible();
  await expect(unit.getByRole('button', { name: 'Beinbeugen liegend hinzufügen' })).toHaveCount(0);

  await unit.getByRole('link', { name: 'Übungsbibliothek' }).click();
  await expect(page.locator('.tm-exercise h3')).toHaveText(['Erhöhter Liegestütz']);
  await page.getByRole('checkbox', { name: 'Auch andere Übungen zeigen' }).check();
  await expect(page.locator('.tm-exercise h3')).toHaveText(['Beinbeugen liegend', 'Erhöhter Liegestütz']);
});

test('the sidebar calendar uses dates from the active block and opens the correct week for edits', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-16T12:00:00'));
  await page.setViewportSize({ width: 390, height: 844 });
  await emptyWorkspace(page);
  const items = [{ id: 'catalog-12', name: 'Kniebeuge', sets: 2, reps: 6, weight: 0, rest: 60 }];
  const unit = { id: 'unit', name: 'Wochenvorlage', days: [1], items };
  const program = { id: 'block', name: 'Mein Block', type: 'standard', units: [unit],
    block: { start: '2026-12-14', weeks: [
      { units: [{ ...unit, name: 'Erste Blockeinheit', days: [3] }] },
      { units: [{ ...unit, name: 'Zweite Blockeinheit', days: [5] }] }
    ] } };
  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: false }, revision: 1, document: {
      plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: program.id,
      history: [], programs: [program], weeklyGoal: 0
    }
  } }));
  await page.goto('/trainingsplaene?plan=block&ansicht=calendar');
  await expect(page).toHaveURL(/\/kalender\?plan=block$/);
  await expect(page.getByRole('heading', { name: 'Trainingskalender' })).toBeVisible();
  const days = page.locator('.tm-calendar-days');
  await expect(days.locator('[aria-current="date"]')).toContainText('Erste Blockeinheit');
  await expect(days).not.toContainText('Wochenvorlage');
  await page.getByRole('button', { name: 'Nächste Woche' }).click();
  await expect(days).toContainText('Zweite Blockeinheit');
  await expect(days).not.toContainText('Erste Blockeinheit');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await days.getByRole('link', { name: 'Zweite Blockeinheit bearbeiten' }).click();
  await expect(page).toHaveURL(/woche=2/);
  const block = page.getByRole('region', { name: 'Trainingsblock', exact: true });
  await expect(block.getByRole('button', { name: /^Woche 2/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(block.getByRole('heading', { name: 'Training: Zweite Blockeinheit' })).toBeVisible();
});

test('manual split setup accepts extra units, renaming and removal before the first save', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await emptyWorkspace(page);
  await page.goto('/trainingsplaene');
  await page.getByLabel('Planname', { exact: true }).fill('Meine Mischung');
  await page.getByRole('radio', { name: /Nein, andere Übungen je nach Tag/ }).check();
  await expect(page.getByText('Ein Training ist eine Gruppe von Übungen', { exact: false })).toBeVisible();
  await expect(page.locator('.tm-create-plan')).not.toContainText(/Splitplan|Einheit/);
  await expect(page.getByLabel('Was willst du in Training 1 üben?')).toHaveValue('Ganzkörper');
  const append = page.getByRole('button', { name: 'Training hinzufügen' });
  await append.click();
  await append.click();
  await page.getByRole('button', { name: 'Training 2 entfernen' }).click();
  const names = ['Technik', 'Mobilität', 'Beine'];
  for (const [index, name] of names.entries()) {
    await page.getByLabel('Name für Training ' + (index + 1)).fill(name);
  }
  await page.getByLabel('Was willst du in Training 3 üben?').selectOption('Vorderer Oberschenkel');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole('button', { name: 'Weiter zur Übungsauswahl', exact: true }).click();
  await page.getByRole('button', { name: 'Übungen selbst wählen' }).click();
  const switcher = page.getByRole('navigation', { name: 'Training zum Bearbeiten auswählen' });
  await expect(switcher.getByRole('button')).toHaveCount(3);
  await switcher.getByRole('button', { name: /^Beine/ }).click();
  await expect(page.locator('.tm-unit:visible').getByLabel('Was möchtest du hier trainieren?')).toHaveValue('Vorderer Oberschenkel');
});


test('a missing name opens a visible dialog from the bottom of the mobile plan form', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await emptyWorkspace(page);
  await page.goto('/trainingsplaene');
  await page.getByRole('radio', { name: /Nein, andere Übungen je nach Tag/ }).check();
  await page.getByRole('button', { name: 'Training hinzufügen' }).click();
  const planName = page.getByLabel('Planname', { exact: true });
  const thirdName = page.getByRole('textbox', { name: 'Name für Training 3', exact: true });
  const next = page.getByRole('button', { name: 'Weiter zur Übungsauswahl' });
  await thirdName.fill('');
  await next.scrollIntoViewIfNeeded();
  await expect(planName).not.toBeInViewport();
  await next.click();

  const missingPlan = page.getByRole('dialog', { name: 'Der Planname fehlt' });
  await expect(missingPlan).toBeInViewport();
  await expect(missingPlan.getByRole('button', { name: 'Zum Plannamen' })).toBeFocused();
  await missingPlan.getByRole('button', { name: 'Zum Plannamen' }).click();
  await expect(planName).toBeFocused();
  await expect(planName).toBeInViewport();
  await expect(planName).toHaveAttribute('aria-invalid', 'true');
  await planName.fill('Meine Trainingswoche');

  await next.click();
  const missingTraining = page.getByRole('dialog', { name: 'Der Name für Training 3 fehlt' });
  await expect(missingTraining).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(thirdName).toBeFocused();
  await expect(thirdName).toBeInViewport();
  await thirdName.fill('Ausdauer');
  await next.click();
  await expect(page.getByRole('heading', { name: 'Wie möchtest du die Übungen auswählen?' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('a measurement cannot accidentally be linked to an exercise absent from the actual block', async ({ page }) => {
  await emptyWorkspace(page);
  const original = { id: 'catalog-12', name: 'Kniebeuge', sets: 1, reps: 8, weight: 0, rest: 30 };
  const planned = { ...original, id: 'catalog-19', name: 'Wandliegestütz' };
  const unit = { id: 'one', name: 'Mein Training', days: [1], items: [original] };
  const blockUnit = { ...unit, items: [planned] };
  const plan = { id: 'block-review', name: 'Mein Plan', type: 'standard', units: [unit],
    block: { start: '2026-12-14', weeks: [{ units: [blockUnit] }, { units: [blockUnit] }] } };
  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: false }, revision: 1, document: {
      plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: plan.id, history: [], programs: [plan], weeklyGoal: 0
    }
  } }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [original, planned] }));
  await page.goto('/trainingsplaene?plan=block-review&ansicht=goals');
  await page.getByRole('button', { name: 'Messziel einrichten' }).click();
  await page.getByLabel('Was möchtest du beobachten?').selectOption('strength');
  const select = page.getByLabel('Übung für die Messung');
  await expect(select).toHaveValue(planned.id);
  await expect(select.getByRole('option', { name: original.name })).toHaveCount(0);
  await page.getByRole('button', { name: 'Messziel speichern' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Messziel dem Plan zugeordnet' })).toBeVisible();
});
