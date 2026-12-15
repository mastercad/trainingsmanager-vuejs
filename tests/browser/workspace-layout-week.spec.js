const { test, expect } = require('@playwright/test');

const date = new Date('2026-12-15T12:00:00Z');
const exercise = { id: 'catalog-11', name: 'Rudern mit der Kurzhantel' };
const base = {
  plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null,
  history: [], programs: [], weeklyGoal: 1
};

async function open(page, document = base) {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  await page.clock.setFixedTime(date);
  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: false }, revision: 1, document
  } }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [exercise] }));
  await page.route('**/api/training-workspace/goals/*/sensors', route => route.fulfill({ json: { activities: [], removed: [] } }));
  await page.goto('/verlauf');
}

test('derives the weekly goal solely from scheduled appointments in the active plan', async ({ page }) => {
  const active = { id: 'plan', name: 'Drei Einheiten', type: 'split', units: [
    { id: 'monday', name: 'Kraft Montag', days: [1], items: [exercise] },
    { id: 'wednesday', name: 'Kraft Mittwoch', days: [3], items: [exercise] },
    { id: 'friday', name: 'Kraft Freitag', days: [5], items: [exercise] }
  ] };
  const entry = {
    name: 'Erledigt', startedAt: Date.parse('2026-12-14T11:00:00Z'),
    finishedAt: Date.parse('2026-12-14T12:00:00Z'), logs: [], incomplete: false
  };
  await open(page, { ...base, programs: [active], activeProgramId: active.id, history: [
    { ...entry, unitId: 'monday', programId: active.id },
    { ...entry, startedAt: entry.startedAt + 1, unitId: 'monday', programId: active.id },
    { ...entry, startedAt: entry.startedAt + 2, name: 'Freies Training' }
  ] });
  const goal = page.getByRole('region', { name: 'Wochenziel', exact: true });
  await expect(goal.getByRole('heading', { name: 'Wochenziel aus deinem Trainingsplan' })).toBeVisible();
  await expect(goal).toContainText('1 von 3 geplanten Einheiten abgeschlossen');
  await expect(goal.getByRole('progressbar')).toHaveAttribute('max', '3');
  await expect(goal.getByRole('combobox')).toHaveCount(0);
});

for (const width of [1440, 390]) {
  test('reference form keeps normal-sized controls at viewport width ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page);
    const analysis = page.getByRole('region', { name: 'Trainingsziele und Leistung' });
    await analysis.getByText('Referenzziel anlegen', { exact: true }).click();
    await analysis.getByRole('button', { name: 'Eigenen Test beschreiben' }).click();
    const discipline = analysis.getByRole('combobox', { name: 'Disziplin', exact: true });
    const metric = analysis.getByRole('combobox', { name: 'Messgröße', exact: true });
    const field = analysis.getByLabel('Testvorgabe');
    const save = analysis.getByRole('button', { name: 'Referenzziel speichern' });
    for (const control of [discipline, metric, save]) {
      const box = await control.boundingBox();
      expect(box.height).toBeLessThan(75);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    }
    const first = await discipline.boundingBox();
    const second = await metric.boundingBox();
    const protocol = await field.boundingBox();
    expect(protocol.width).toBeGreaterThanOrEqual(first.width);
    if (width > 600) expect(second.x).toBeGreaterThan(first.x);
    else expect(second.y).toBeGreaterThan(first.y);
    await analysis.screenshot({ path: '/tmp/tm-reference-form-' + width + '.png' });
  });
}

test('an empty history directs the user to the existing plan and keeps the optional forms out of the way', async ({ page }) => {
  const active = { id: 'my-plan', name: 'Kraft für den Alltag', type: 'standard', units: [
    { id: 'wednesday', name: 'Meine erste Einheit', days: [3], items: [exercise] }
  ] };
  await open(page, { ...base, programs: [active], activeProgramId: active.id });
  const next = page.getByRole('region', { name: 'Mit deinem Trainingsplan starten' });
  await expect(next).toContainText('Meine erste Einheit');
  await expect(next.getByRole('link', { name: 'Trainingsplan und Übungen ansehen' })).toHaveAttribute('href', '/trainingsplaene?plan=my-plan');
  await expect(page.getByLabel('Kleinste für dich relevante Änderung', { exact: false })).not.toBeVisible();
  await expect(page.getByLabel('Kalenderplan für den Wochenvergleich')).not.toBeVisible();
});

test('offers one direct step after the first session and starts with templates instead of a form', async ({ page }) => {
  const entry = {
    name: 'Meine erste Einheit', startedAt: date.getTime() - 60000,
    finishedAt: date.getTime() - 1000, logs: [], incomplete: false
  };
  await open(page, { ...base, history: [entry] });
  const primary = page.getByRole('region', { name: 'Eine Vergleichsmessung für dein Ziel festlegen' });
  await primary.getByRole('button', { name: 'Passende Testvorlage ansehen' }).click();
  const analysis = page.getByRole('region', { name: 'Trainingsziele und Leistung' });
  await expect(analysis.getByLabel('Geführte Testvorlage')).toBeFocused();
  await expect(analysis.getByLabel('Testvorgabe')).not.toBeVisible();
  await analysis.getByLabel('Geführte Testvorlage').selectOption('strength');
  await analysis.getByRole('button', { name: 'Vorlage übernehmen' }).click();
  await expect(analysis.getByLabel('Testvorgabe')).toHaveValue(/Gleiche Übung/);
  await expect(analysis.getByLabel(/Kleinste für dich relevante Änderung/)).not.toHaveAttribute('required', '');
  await analysis.getByRole('button', { name: 'Referenzziel speichern' }).click();
  await expect(analysis.getByRole('combobox', { name: 'Referenzziel', exact: true })).toContainText('Saubere Wiederholungen');
});
