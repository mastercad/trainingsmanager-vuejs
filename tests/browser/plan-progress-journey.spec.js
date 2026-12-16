const { test, expect } = require('@playwright/test');

const objective = 'Treppen im Alltag leichter bewältigen';
const exercise = {
  id: 'catalog-12', name: 'Kniebeuge ohne Gewicht', area: 'Beine',
  description: 'Beuge die Knie kontrolliert und richte dich anschließend wieder auf.',
  equipment: 'Ohne Geräte', requiredEquipment: [], measurement: 'reps',
  beginnerGoal: 'strength', movement: 'knee-dominant', movementLabel: 'Kniebetonte Bewegung'
};
const initial = {
  plan: { name: 'Freies Training', items: [] }, session: null, activeProgramId: null,
  programs: [], weeklyGoal: 0, history: [], performanceGoals: []
};

async function workspace(page, document = initial) {
  let saved = structuredClone(document);
  let revision = 1;
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  await page.route('**/api/training-workspace', route => {
    if (route.request().method() === 'PUT') {
      saved = route.request().postDataJSON().document;
      revision++;
    }
    return route.fulfill({ json: { account: { admin: false }, revision, document: saved } });
  });
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [exercise] }));
  await page.route('**/api/training-workspace/goals/*/sensors', route => route.fulfill({ json: { activities: [], removed: [] } }));
  return () => saved;
}

test('carries a freely named goal from guidance through the plan, exercise, workout and reference measurement', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const persisted = await workspace(page);
  await page.goto('/einstieg');
  await page.getByLabel('Was möchtest du erreichen?').selectOption('custom');
  await page.getByLabel('Was soll sich für dich ändern?').fill(objective);
  await page.getByLabel('Womit möchtest du anfangen?').selectOption('strength');
  await page.getByRole('button', { name: 'Meine Einheit ansehen' }).click();
  const proposal = page.getByRole('region', { name: 'Dein Trainingsvorschlag' });
  await expect(proposal.getByRole('heading', { name: objective })).toBeVisible();
  await expect(proposal).toContainText('Kniebetonte Bewegung');
  await proposal.getByText('Diese Einheit für meine Woche einplanen', { exact: true }).click();
  await proposal.getByRole('checkbox', { name: 'Montag' }).check();
  await proposal.getByRole('button', { name: 'Als Wochenplan speichern' }).click();
  await expect(page).toHaveURL(/\/trainingsplaene\?plan=/);
  await expect.poll(() => persisted().programs[0]?.objective).toBe(objective);
  const planId = persisted().programs[0].id;

  const prescription = page.locator('.tm-prescription').first();
  await prescription.getByText('Vorgaben ändern', { exact: true }).click();
  await expect(prescription.getByLabel('Persönliche Notiz zur Übung')).toHaveValue(/Kniebetonte Bewegung/);
  await prescription.getByRole('link', { name: 'Anleitung für Kniebeuge ohne Gewicht' }).click();
  await expect(page.getByRole('region', { name: 'Übung für deinen Trainingsplan' })).toContainText(objective);
  await expect(page.getByText(exercise.description, { exact: true }).first()).toBeVisible();
  await page.getByRole('link', { name: 'Zurück zu meinem Plan' }).click();
  await page.getByRole('button', { name: 'Training starten' }).first().click();
  await expect(page.getByText('Planziel · ' + objective)).toBeVisible();
  await expect(page.getByText('Du übst dieses Bewegungsmuster · Kniebetonte Bewegung')).toBeVisible();
  await page.getByRole('button', { name: 'Satz erfassen' }).click();
  await page.getByRole('button', { name: 'Einheit abschließen' }).click();
  await expect(page).toHaveURL(new RegExp('/verlauf\\?plan=' + planId + '$'));
  const progress = page.getByRole('region', { name: objective });
  await expect(progress).toContainText('1 erfasste Einheit · 1 Aufzeichnung · 0 Referenzmessungen');
  await expect(progress).toContainText('1 von 1 geplanten Sätzen oder Durchgängen erfasst.');
  await progress.getByRole('button', { name: 'Letztes Trainingsprotokoll öffnen' }).click();
  await expect(page.locator('.tm-history').first()).toBeFocused();
  await progress.getByRole('button', { name: 'Vergleichsmessung für diesen Plan vorbereiten' }).click();
  const analysis = page.getByRole('region', { name: 'Trainingsziele und Leistung' });
  await analysis.getByLabel('Geführte Testvorlage').selectOption('strength');
  await analysis.getByRole('button', { name: 'Vorlage übernehmen' }).click();
  await expect(analysis.getByLabel('Für das neue Ziel relevante Übungen')).toHaveValues([exercise.id]);
  await analysis.getByRole('button', { name: 'Referenzziel speichern' }).click();
  await analysis.getByText('Referenzmessung erfassen', { exact: true }).click();
  await analysis.getByRole('spinbutton', { name: 'Gültige Wiederholungen', exact: true }).fill('5');
  await analysis.getByRole('button', { name: 'Messung speichern' }).click();

  await expect(progress).toContainText('1 Referenzmessung');
  await expect(analysis.getByText(/Zu wenig Vergleichsdaten/).first()).toBeVisible();
  await expect.poll(() => persisted().performanceGoals[0]).toMatchObject({
    programId: planId, programObjective: objective, exerciseIds: [exercise.id], records: [{ values: { reps: 5 } }]
  });
  await expect.poll(() => persisted().history[0]).toMatchObject({ programId: planId, programObjective: objective, logs: [{ reps: 5 }] });
  await progress.getByRole('link', { name: 'Planziel und Übungen ansehen' }).click();
  await expect(page).toHaveURL(new RegExp('/trainingsplaene\\?plan=' + planId + '$'));
});

test('scopes the journal and calendar to a plan even when several plans use the same exercise', async ({ page }) => {
  const item = { ...exercise, sets: 1, reps: 5, rest: 0, weight: 0 };
  const makePlan = (id, name) => ({ id, name, objective, type: 'standard', units: [{ id: id + '-unit', name: 'Kraft', days: [1], items: [item] }] });
  const plans = [makePlan('plan-a', 'Erster Plan'), makePlan('plan-b', 'Zweiter Plan')];
  const entry = (name, programId, offset) => ({
    name, programId, startedAt: Date.now() - 60000 - offset, finishedAt: Date.now() - 1000 - offset,
    items: [item], logs: [{ slot: '0:1', name: item.name, reps: 5, weight: 0 }]
  });
  const replaced = entry('Einheit aus A', 'plan-a', 1);
  replaced.plannedItems = [{ ...item, trainingPurpose: 'Aufstehen unter den geplanten Bedingungen üben' }];
  replaced.items = [{ ...item, id: 'catalog-19', name: 'Aufstehen von der Bank' }];
  replaced.logs[0].name = 'Aufstehen von der Bank';
  await workspace(page, { ...initial, activeProgramId: 'plan-b', programs: plans, history: [
    replaced, entry('Einheit aus B', 'plan-b', 2), entry('Freie Einheit', null, 3)
  ] });
  await page.goto('/verlauf?plan=plan-a');
  await expect(page.getByRole('region', { name: 'Erster Plan' })).toContainText('1 erfasste Einheit');
  await expect(page.locator('.tm-history h2')).toHaveText(['Einheit aus A']);
  await expect(page.locator('.tm-history')).toContainText('Aufstehen von der Bank wurde statt Kniebeuge ohne Gewicht ausgeführt.');
  await expect(page.locator('.tm-history')).toContainText('Ursprünglicher Übungszweck · Aufstehen unter den geplanten Bedingungen üben');
  await page.getByRole('link', { name: 'Gesamtverlauf' }).click();
  await expect(page.locator('.tm-history h2')).toHaveText(['Einheit aus A', 'Einheit aus B', 'Freie Einheit']);
});

test('links an existing reference explicitly and preserves it when its plan is removed', async ({ page }) => {
  const item = { ...exercise, sets: 1, reps: 5, rest: 0, weight: 0 };
  const id = 'plan-existing';
  const date = Date.now() - 86400000;
  const persisted = await workspace(page, { ...initial, programs: [{
    id, name: 'Mein Plan', type: 'standard', units: [{ id: 'existing-unit', name: 'Einheit', days: [1], items: [item] }]
  }], performanceGoals: [{
    id: 'existing-goal', name: 'Vorhandener Test', discipline: 'strength', metric: 'reps',
    protocol: 'Gleiche Ausführung', tolerance: 1, records: [{ id: 'first-test', date, values: { reps: 5 } }]
  }] });
  await page.goto('/trainingsplaene?plan=' + id);
  await page.getByText('Plan bearbeiten', { exact: true }).click();
  const field = page.getByLabel('Persönliche Notiz zum Plan (optional)');
  await field.fill(objective);
  await field.blur();
  await expect.poll(() => persisted().programs[0]?.objective).toBe(objective);
  await page.getByRole('button', { name: 'Ziele', exact: true }).click();
  await page.getByRole('link', { name: 'Verlauf und Messungen zu diesem Plan' }).click();
  await expect(page.getByRole('region', { name: 'Mein Plan' })).toContainText('0 Referenzmessungen');
  await page.getByText('Vorhandenes Referenzziel diesem Plan zuordnen', { exact: true }).click();
  await page.getByLabel('Ungebundenes Referenzziel').selectOption('existing-goal');
  await page.getByRole('button', { name: 'Mit diesem Plan verbinden' }).click();
  await expect(page.getByRole('region', { name: 'Mein Plan' })).toContainText('1 Referenzmessung');
  await expect.poll(() => persisted().performanceGoals[0]?.programId).toBe(id);
  await page.getByRole('link', { name: 'Planziel und Übungen ansehen' }).click();
  await page.getByText('Plan bearbeiten', { exact: true }).click();
  await page.getByText('Plan löschen', { exact: true }).first().click();
  await page.getByRole('button', { name: 'Plan löschen', exact: true }).click();
  await expect.poll(() => persisted().programs.length).toBe(0);
  await page.goto('/verlauf?plan=' + id);
  await expect(page.getByRole('region', { name: 'Mein Plan' })).toContainText('Der Plan wurde entfernt');
  await expect(page.getByRole('region', { name: 'Mein Plan' })).toContainText('1 Referenzmessung');
  await expect(page.getByRole('combobox', { name: 'Referenzziel', exact: true })).toContainText('Vorhandener Test');
});

test('shows direct exercise order controls and opens the measurement setup for the selected plan', async ({ page }) => {
  const id = 'plan-order';
  const first = { ...exercise, sets: 2, reps: 6, rest: 60, weight: 0 };
  const second = { ...first, id: 'catalog-13', name: 'Beckenheben' };
  const saved = await workspace(page, { ...initial, programs: [{
    id, name: 'Mein neuer Plan', type: 'standard', units: [{ id: 'unit', name: 'Einheit', days: [1], items: [first, second] }]
  }] });
  await page.goto('/trainingsplaene?plan=' + id);
  const items = page.locator('.tm-prescription h3');
  await expect(items).toHaveText([first.name, second.name]);
  await page.getByRole('button', { name: 'Beckenheben nach oben verschieben' }).click();
  await expect(items).toHaveText([second.name, first.name]);
  await expect.poll(() => saved().programs[0].units[0].items.map(item => item.id)).toEqual([second.id, first.id]);
  const handle = page.getByTitle('Beckenheben an eine andere Position ziehen');
  await handle.dragTo(page.locator('.tm-prescription').nth(1));
  await expect(items).toHaveText([first.name, second.name]);
  await expect.poll(() => saved().programs[0].units[0].items.map(item => item.id)).toEqual([first.id, second.id]);
  await page.getByRole('button', { name: 'Ziele', exact: true }).click();
  await page.getByRole('button', { name: 'Messziel einrichten' }).click();
  await page.getByLabel('Was möchtest du beobachten?').selectOption('strength');
  await page.getByLabel('Übung für die Messung').selectOption(first.id);
  await page.getByRole('button', { name: 'Messziel speichern' }).click();
  await expect(page).toHaveURL(/\/trainingsplaene\?plan=plan-order&ansicht=goals$/);
  await expect.poll(() => saved().performanceGoals[0]).toMatchObject({
    programId: id, discipline: 'strength', metric: 'reps', exerciseIds: [first.id], records: []
  });
});

test('each measurement keeps its own finding and opens the corresponding record', async ({ page }) => {
  const item = { ...exercise, sets: 1, reps: 5, rest: 0, weight: 0 };
  const id = 'two-goals';
  const unit = { id: 'monday', name: 'Krafttraining', days: [new Date().getDay()], items: [item] };
  const program = { id, name: 'Mein Plan', type: 'standard', units: [unit] };
  const date = Date.now() - 300000;
  const walking = { id: 'walk', programId: id, discipline: 'run', metric: 'time', name: 'Feste Gehstrecke',
    protocol: 'Auf derselben Runde gehen', target: 900, validForDays: 14,
    records: [{ id: 'first-walk', date, values: { seconds: 870, distance: 1500 }, conditions: 'Gleiche Strecke' }] };
  const strength = { id: 'strength', programId: id, discipline: 'strength', metric: 'reps',
    name: 'Feste Kniebeuge', protocol: 'Gleiche Kniebeuge', records: [] };
  await workspace(page, { ...initial, activeProgramId: id, programs: [program], performanceGoals: [walking, strength],
    history: [{ name: unit.name, programId: id, unitId: unit.id, startedAt: date - 600000, finishedAt: date,
      items: [item], logs: [{ slot: '0:1', name: item.name, reps: 5, weight: 0 }], skipped: [] }] });
  await page.goto('/verlauf?plan=' + id);
  const review = page.getByRole('region', { name: 'Was jetzt sinnvoll ist' });
  await expect(review).toContainText('Zielwert bei der letzten gültigen Messung erreicht');
  const unmeasured = review.getByRole('listitem').filter({ hasText: 'Feste Kniebeuge' });
  await expect(unmeasured).toContainText('zu wenige vergleichbare Werte');
  await unmeasured.getByRole('button', { name: 'Messung und Vergleich ansehen' }).click();
  await expect(page.getByRole('combobox', { name: 'Referenzziel', exact: true })).toHaveValue('strength');
});
