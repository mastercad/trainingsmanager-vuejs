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

test('opens the actual workload and shows the evidence for a repeated exposure', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const now = Date.now();
  const exercise = { id: 'catalog-31', name: 'Aufsteigen', sets: 1, reps: 6, weight: 0 };
  const entry = {
    startedAt: now - 90000, finishedAt: now - 30000, name: 'Alltagstraining',
    items: [exercise], logs: [{ slot: '0:1', name: exercise.name, reps: 6, weight: 0 }]
  };
  const goal = {
    id: 'step-test', name: 'Aufsteigen mit festem Aufbau', metric: 'load', discipline: 'strength',
    exerciseIds: [exercise.id], tolerance: 1, protocol: 'Stufe 20 cm, gleicher Aufbau',
    records: Array.from({ length: 6 }, (_, index) => ({
      id: 'attempt-' + index, date: now - (5 - index) * 7 * 86400000,
      variant: '', conditions: 'Stufe 20 cm', values: { load: index < 3 ? 5 : 8 },
      details: { standard: 'Kontrolliert', motion: 'Gleiche Stufenhöhe', device: 'Stufe' },
      extras: { reps: 6, reserve: 1 }
    }))
  };
  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: false }, revision: 1, document: {
      plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null,
      history: [entry], programs: [], weeklyGoal: 0, performanceGoals: [goal]
    }
  } }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [exercise] }));
  const observation = {
    at: entry.finishedAt, sessionName: entry.name, recordedSets: 2, plannedSets: 2, exerciseCompleted: true,
    response: 'manageable', responsesRecorded: 1, sets: [{ repetitions: 6, weight: 0, reserve: 2, context: 'Stufe 20 cm' }, { repetitions: 6, weight: 0, reserve: 2, restBefore: 43, context: 'Stufe 20 cm' }]
  };
  await page.route('**/api/training-workspace/load-evidence', route => route.fulfill({ json: {
    activities: [{ exerciseId: exercise.id, name: exercise.name,
      latestMeasured: observation, observations: [
        observation,
        { ...observation, at: entry.finishedAt - 5000, sessionName: 'Weitere aktuelle Einheit' },
        ...[8, 10].map(days => ({
          ...observation, at: now - days * 86400000, sessionName: 'Vorige Einheit',
          sets: observation.sets.map(set => ({ ...set, weight: 2 }))
        }))
      ],
      comparableObservations: [{ at: now - 86400000, recordedSets: 2, response: 'difficult', responsesRecorded: 1 }] }]
  } }));
  await page.goto('/verlauf');
  const panel = page.getByRole('region', { name: 'Dokumentierte Belastung' });
  await panel.getByText('Belastung und Belege ansehen').click();
  await expect(panel.locator('p:visible').filter({ hasText: '1 von 2 erfassten Sätzen oder Durchgängen mit Rückmeldung · Als gut machbar gemeldet' })).toBeVisible();
  await expect(panel.getByText(/Als zu anstrengend gemeldet/)).toBeVisible();
  await expect(panel.getByText('Die gemessene Leistung hat sich verbessert.', { exact: false })).toBeVisible();
  const currentFitness = panel.getByRole('region', { name: 'Leistung aus deinem Training' });
  await expect(currentFitness).toContainText('Du hast in mindestens einem Satz weniger Zusatzlast bewegt.');
  await currentFitness.getByText('4 Vergleichspaare ansehen', { exact: true }).click();
  await expect(currentFitness.locator('details[open] li')).toHaveCount(4);
  await expect(currentFitness).toContainText('2 Einheiten der letzten sieben Tage und 2 Einheiten der sieben Tage davor.');
  await expect(currentFitness).toContainText('Erfasste Pausen in den aktuellen Einheiten 43 s.');
  await currentFitness.getByText('Zugrunde liegende Trainingseinträge', { exact: true }).click();
  await currentFitness.getByRole('button', { name: /Alltagstraining/ }).click();
  await expect(panel.getByText(/Pause davor 43 s/).filter({ visible: true })).toBeVisible();
  await panel.getByText('Messwerte und Testvorgabe ansehen', { exact: true }).click();
  await expect(panel.getByText(/Im aktuellen Vergleich/)).toHaveCount(6);
  await expect(panel.getByText('6 Wiederholungen · 0 kg · 2 Wiederholungen in Reserve · Stufe 20 cm').filter({ visible: true })).toHaveCount(1);
});
