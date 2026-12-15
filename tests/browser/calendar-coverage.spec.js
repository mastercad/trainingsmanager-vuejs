const { test, expect } = require('@playwright/test');

test('calendar marks missed, replaced and pending units and exposes coverage', async ({ page }) => {
  const localNow = new Date(2026, 11, 16, 12);
  await page.clock.setFixedTime(localNow);
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const scheduled = { id: 'catalog-12', name: 'Kabelrudern', reps: 8, sets: 2, weight: 20 };
  const alternative = { ...scheduled, id: 'catalog-13', name: 'Bandrudern' };
  const unit = { id: 'rudern', name: 'Krafteinheit', days: [1, 2, 4], items: [scheduled] };
  const plan = {
    id: 'block', name: 'Trainingsblock', type: 'standard', units: [unit],
    block: { start: '2026-12-14', weeks: [{ units: [unit] }] }
  };
  const finishedAt = +new Date(2026, 11, 15, 15);
  const completed = {
    name: unit.name, programId: plan.id, unitId: unit.id, blockStart: plan.block.start, scheduledFor: '2026-12-15',
    startedAt: finishedAt - 600000, finishedAt, plannedItems: [scheduled], items: [alternative],
    logs: [{ slot: '0:1', name: alternative.name, reps: 8, weight: 20 }]
  };

  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: false }, revision: 1, document: {
      plan: { name: 'Freies Training', items: [] }, session: null, activeProgramId: plan.id, programs: [plan],
      history: [completed], weeklyGoal: 0
    }
  } }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [
    { ...scheduled, movement: 'horizontal-pull' }, { ...alternative, movement: 'horizontal-pull' }
  ] }));
  await page.goto('/verlauf');

  const comparison = page.getByRole('region', { name: 'Trainingsvergleich nach Bewegungsmuster' });
  await expect(comparison.getByText('Kalender-Soll · 6 Sätze oder Durchgänge')).toBeVisible();
  await comparison.getByText('Termine dieser Woche').click();
  await expect(comparison.getByText('14. Dez. · Krafteinheit · Ausgelassen im Tagebuch')).toBeVisible();
  await expect(comparison.getByText('15. Dez. · Krafteinheit · Mit Ersatzübung abgeschlossen')).toBeVisible();
  await expect(comparison.getByText('17. Dez. · Krafteinheit · Noch nicht absolviert · offen')).toBeVisible();
  await expect(comparison.getByText(/Bewegungsmuster für 1 von 1/)).toBeVisible();
  const block = page.getByRole('region', { name: 'Trainingsblock im Verlauf' });
  await expect(block.getByText(/Krafteinheit · Mit Ersatzübung abgeschlossen/)).toBeVisible();
});

test('uses saved versions for missed dates after a recurring schedule changes', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 16, 12));
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const drill = { id: 'catalog-12', name: 'Kabelrudern', reps: 8, sets: 2, weight: 20 };
  const monday = { id: 'rudern', name: 'Krafteinheit', days: [1], items: [drill] };
  const friday = { ...monday, days: [5] };
  const plan = { id: 'weekplan', name: 'Wochenplan', type: 'standard', units: [friday] };
  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: false }, revision: 1, document: {
      plan: { name: 'Freies Training', items: [] }, session: null, activeProgramId: plan.id, programs: [plan],
      history: [], weeklyGoal: 0, calendarVersions: [
        { from: '2026-12-07', programId: plan.id, programName: plan.name, units: [monday] },
        { from: '2026-12-10', programId: plan.id, programName: plan.name, units: [friday] }
      ]
    }
  } }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [
    { ...drill, movement: 'horizontal-pull' }
  ] }));
  await page.goto('/verlauf');

  const comparison = page.getByRole('region', { name: 'Trainingsvergleich nach Bewegungsmuster' });
  const compact = comparison.getByText('Geplante Einheiten und Bewegungen ansehen');
  await compact.click();
  await expect(comparison.getByText('Kalender-Soll · 4 Sätze oder Durchgänge')).toBeVisible();
  await comparison.getByText('Termine dieser Woche').first().click();
  await expect(comparison.getByText('7. Dez. · Krafteinheit · Ausgelassen im Tagebuch')).toBeVisible();
  await expect(comparison.getByText('11. Dez. · Krafteinheit · Ausgelassen im Tagebuch')).toBeVisible();
  await expect(comparison.getByText('14. Dez. · Krafteinheit · Ausgelassen im Tagebuch')).toHaveCount(0);
});
