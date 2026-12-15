const { test, expect } = require('@playwright/test');

test('an unpublished record stays out of the athlete library and its existing plan data is not changed', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const published = { id: 'catalog-12', name: 'Beckenheben', selectable: true, equipment: 'Trainingsmatte', style: 'Eigengewicht' };
  const draft = { id: 'catalog-13', name: 'Übungsentwurf', selectable: false, equipment: 'Keine Angabe', style: '' };
  const oldItem = { ...draft, sets: 2, reps: 8, weight: 0, rest: 60 };
  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: false }, revision: 1, document: {
      plan: { name: 'Alter Entwurf', items: [oldItem] }, session: null, activeProgramId: null,
      history: [], programs: [], weeklyGoal: 0
    }
  } }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [published, draft] }));

  await page.goto('/uebungen');
  await expect(page.locator('.tm-exercise h3')).toHaveText('Beckenheben');
  await page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('link', { name: 'Training', exact: true }).click();
  await expect(page.locator('.tm-prescription h3')).toHaveText('Übungsentwurf');
});
