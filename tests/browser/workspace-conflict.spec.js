const { test, expect } = require('@playwright/test');

const document = {
  plan: { name: 'Alter Entwurf', items: [] }, session: null, activeProgramId: null,
  history: [], programs: [], weeklyGoal: 2
};

test('a concurrent update can be compared and merged without losing the local draft', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  let fetched = 0;
  let updated;
  await page.route('**/api/training-workspace', route => {
    if (route.request().method() === 'GET') {
      fetched++;
      return route.fulfill({ json: {
        account: { admin: false }, revision: fetched === 1 ? 1 : 2,
        document: fetched === 1 ? document : { ...document, weeklyGoal: 4 }
      } });
    }
    const request = route.request().postDataJSON();
    if (request.revision === 1) return route.fulfill({ status: 409, json: {} });
    updated = request.document;
    return route.fulfill({ json: { revision: 3 } });
  });
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [] }));
  await page.goto('/training');
  await page.getByText('Name der Einheit ändern', { exact: true }).click();
  await page.getByLabel('Name der Einheit').fill('Neuer Entwurf');
  await page.getByLabel('Name der Einheit').blur();
  await expect(page.getByRole('alert')).toContainText('anderen Gerät');
  await page.getByRole('button', { name: 'Änderungen vergleichen' }).click();
  const comparison = page.getByRole('region', { name: 'Änderungen vergleichen' });
  await expect(comparison).toContainText('Neuer Entwurf');
  await expect(comparison).toContainText('4 Einheiten pro Woche');
  await comparison.getByRole('button', { name: 'Auswahl speichern' }).click();
  await expect(page.getByRole('status', { name: 'Speicherstatus' })).toHaveText('Dein Trainingsstand ist im Konto gespeichert.');
  expect(updated.plan.name).toBe('Neuer Entwurf');
  expect(updated.weeklyGoal).toBe(4);
});

test('a failed save can be retried without losing what was entered', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const completedWorkout = {
    name: 'Kniebeugen zu Hause',
    startedAt: Date.now() - 60000,
    finishedAt: Date.now(),
    items: [{ id: 'catalog-12', name: 'Kniebeugen', sets: 1, reps: 8, weight: 0, rest: 0 }],
    logs: [{ slot: '0:1', reps: 8, weight: 0 }],
    skipped: []
  };
  let writes = 0;
  let savedGoal;
  await page.route('**/api/training-workspace', route => {
    if (route.request().method() === 'GET') {
      return route.fulfill({ json: { account: { admin: false }, revision: 1, document: {
        ...document, history: [completedWorkout]
      } } });
    }
    writes++;
    if (writes === 2) savedGoal = route.request().postDataJSON().document.weeklyGoal;
    return writes === 1 ? route.fulfill({ status: 500, json: {} }) : route.fulfill({ json: { revision: 2 } });
  });
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [] }));
  await page.goto('/verlauf');
  await page.getByRole('combobox', { name: 'Einheiten pro Woche' }).selectOption('5');
  await expect(page.getByRole('alert')).toContainText('konnten nicht gespeichert werden');
  await page.getByRole('button', { name: 'Speichern erneut versuchen' }).click();
  await expect(page.getByRole('status', { name: 'Speicherstatus' })).toHaveText('Dein Trainingsstand ist im Konto gespeichert.');
  await expect(page.getByRole('combobox', { name: 'Einheiten pro Woche' })).toHaveValue('5');
  expect(savedGoal).toBe(5);
});
