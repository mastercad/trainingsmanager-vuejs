const { test, expect } = require('@playwright/test');

test('progress separates interval measurements, compares recorded sessions and filters by date and exercise', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const now = Date.now();
  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: false }, revision: 1,
    document: {
      plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null,
      history: [{ startedAt: now - 90000, finishedAt: now - 30000, name: 'Kondition', incomplete: false,
        logs: [{ name: 'Air Bike', reps: null, duration: 35, distance: 125, weight: 0 }] },
        { startedAt: now - 60 * 86400000 - 90000, finishedAt: now - 60 * 86400000,
          name: 'Rudereinheit', incomplete: false, logs: [{ name: 'Rudern', reps: 12, weight: 20 }] }],
      programs: [], weeklyGoal: 2
    }
  } }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [] }));
  await page.goto('/verlauf');

  await expect(page.getByRole('region', { name: 'Trainingskonstanz' }).locator('meter')).toHaveCount(4);
  const progress = page.getByRole('region', { name: 'Fortschritt pro Übung' });
  await expect(progress.getByLabel('Vergleich')).toHaveValue('duration');
  await expect(progress).toContainText('35 s');
  await progress.getByLabel('Vergleich').selectOption('distance');
  await expect(progress).toContainText('125 m');

  await page.getByRole('searchbox', { name: 'Plan oder Übung suchen' }).fill('Rudern');
  await expect(page.locator('.tm-history h2')).toHaveText('Rudereinheit');
  await expect(progress).toContainText('12 Wdh.');
  await page.getByLabel('Zeitraum').selectOption('28');
  await expect(page.getByText('Für diese Suche und den gewählten Zeitraum gibt es keine Einträge.')).toBeVisible();
});

test('compares treadmill duration, speed changes and incline side by side without inventing unknown values', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const now = Date.now();
  function workout(offset, duration, treadmillPhases) {
    return { startedAt: now - offset - 1000, finishedAt: now - offset, name: 'Gehen', incomplete: false,
      logs: [{ name: 'Gehen am Laufband', duration, treadmillPhases, weight: 0 }] };
  }
  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: false }, revision: 1, document: {
      plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null, programs: [], weeklyGoal: 0,
      history: [
        workout(1000, 60, [{ at: 0, speed: 4, incline: 2 }, { at: 30, speed: 3, incline: null }]),
        workout(86400000, 50, [{ at: 0, speed: 3.5, incline: 0 }])
      ]
    }
  } }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [] }));
  await page.goto('/verlauf');
  const comparison = page.getByRole('region', { name: 'Laufband im Vergleich' });
  await expect(comparison).toContainText('60 Sekunden');
  await expect(comparison).toContainText('50 Sekunden');
  await expect(comparison).toContainText('3,5 km/h');
  await expect(comparison).toContainText('0 %');
  await expect(comparison).toContainText('Steigung ohne Angabe');
});

test('keeps the movement history connected when the exercise changes', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const now = new Date();
  const thisWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7);
  const lastWeek = new Date(thisWeek.getFullYear(), thisWeek.getMonth(), thisWeek.getDate() - 6, 12);
  const rows = [
    { id: 'catalog-1', name: 'Rudern mit Hantel', movement: 'horizontal-pull', sets: 2, reps: 6, weight: 20 },
    { id: 'catalog-2', name: 'Zug am Band', movement: 'horizontal-pull', sets: 1, reps: 12, weight: 0 },
    { id: 'catalog-3', name: 'Beinbeugen sitzend', movement: 'knee-flex', movementLabel: 'Knie beugen' },
    { id: 'catalog-4', name: 'Lateraler Zug', movement: 'custom-547fc42d1df9498ab71ae109', movementLabel: 'Seitlicher Zug mit Rotation' }
  ];
  const workout = (item, date) => ({
    startedAt: date - 1000, finishedAt: date, name: item.name, items: [item],
    logs: [{ slot: '0:1', name: item.name, reps: item.reps, weight: item.weight }]
  });

  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: false }, revision: 1, document: {
      plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null, programs: [], weeklyGoal: 0,
      history: [workout(rows[1], now.getTime()), workout(rows[0], lastWeek.getTime())]
    }
  } }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: rows }));
  await page.goto('/verlauf');

  const comparison = page.getByRole('region', { name: 'Trainingsvergleich nach Bewegungsmuster' });
  const filter = comparison.getByLabel('Trainingsbereich');
  await expect(filter).toHaveValue('');
  await expect(filter.locator('optgroup').filter({ has: page.getByRole('option', { name: 'Knie beugen' }) })).toHaveAttribute('label', 'Weitere Bereiche im Übungskatalog');
  await expect(filter.getByRole('option', { name: 'Seitlicher Zug mit Rotation' })).toHaveCount(1);
  await filter.selectOption('custom-547fc42d1df9498ab71ae109');
  await expect(comparison.locator('meter')).toHaveCount(0);
  await filter.selectOption('horizontal-pull');
  await expect(comparison.locator('meter')).toHaveCount(2);
  await expect(comparison).toContainText('Rudern mit Hantel');
  await expect(comparison).toContainText('Zug am Band');
  await expect(comparison).toContainText('1 von 2 erfasst');
  await expect(comparison).toContainText('1 von 1 erfasst');
});
