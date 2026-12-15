const { test, expect } = require('@playwright/test');

test('a saved unit previews its exercises, replaces only the free workout and can be undone', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const original = { id: 'catalog-12', name: 'Beckenheben', area: 'Gesäß', equipment: 'Trainingsmatte', style: 'Eigengewicht', sets: 2, reps: 8, weight: 0, rest: 60 };
  const imported = { ...original, id: 'catalog-13', name: 'Kniebeuge', area: 'Oberschenkel' };
  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: false }, revision: 1, document: {
      plan: { name: 'Mein Entwurf', items: [original] }, session: null, activeProgramId: null,
      history: [], programs: [{ id: 'plan', name: 'Studio', type: 'standard', units: [{ id: 'unit', name: 'Unterkörper', days: [1], items: [imported] }] }],
      weeklyGoal: 0
    }
  } }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [original, imported] }));

  await page.goto('/training');
  await page.getByText('Gespeicherten Plan übernehmen', { exact: true }).click();
  await page.getByLabel('Gespeicherte Einheit').selectOption('unit');
  const preview = page.getByRole('region', { name: 'Vorschau der gespeicherten Einheit' });
  await expect(preview).toContainText('Studio');
  await expect(preview).toContainText('Unterkörper');
  await expect(preview).toContainText('Kniebeuge');
  await expect(page.locator('.tm-prescription h3')).toHaveText('Beckenheben');

  await page.getByRole('button', { name: 'Aktuellen Entwurf ersetzen' }).click();
  await expect(page.locator('.tm-prescription h3')).toHaveText('Kniebeuge');
  await page.getByRole('button', { name: 'Ersetzung rückgängig machen' }).click();
  await expect(page.locator('.tm-prescription h3')).toHaveText('Beckenheben');
});
