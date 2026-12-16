const { test, expect } = require('@playwright/test');

test('a plan explains estimated overlap and links a compatible opposing movement', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const load = [{ id: 8, name: 'Breiter Rücken', level: 'primary' }];
  const movementPair = { first: 'horizontal-pull', second: 'horizontal-push', label: 'Horizontales Ziehen und Drücken',
    firstLabel: 'Ziehen', secondLabel: 'Drücken' };
  const first = { id: 'catalog-12', name: 'Rudern am Kabel', equipment: 'Kabelzug', requiredEquipment: ['Kabelzug'], area: 'Rücken', style: 'Krafttraining', movement: 'horizontal-pull', movementPair, muscles: load };
  const second = { ...first, id: 'catalog-13', name: 'Rudern sitzend' };
  const suggested = { id: 'catalog-14', name: 'Liegestütz', equipment: 'Ohne Geräte', requiredEquipment: [], area: 'Brust', style: 'Eigengewicht', movement: 'horizontal-push' };
  const items = [first, second].map(exercise => ({ ...exercise, sets: 2, reps: 8, weight: 0, rest: 60 }));
  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: false }, revision: 1, document: {
      plan: { name: 'Mein Training', items }, session: null, activeProgramId: null,
      history: [], programs: [], weeklyGoal: 0
    }
  } }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [first, second, suggested] }));
  await page.goto('/training');
  const balance = page.getByRole('region', { name: 'Muskelbeanspruchung im Training' });
  await expect(balance).toContainText('Geschätzte Muskelbeanspruchung');
  await expect(balance).toContainText('Breiter Rücken');
  await expect(balance).toContainText('4 geplante Sätze');
  await balance.getByText('Bewegungsausgleich prüfen', { exact: true }).click();
  await balance.getByRole('link', { name: 'Liegestütz' }).click();
  await expect(page.locator('.tm-exercise h3')).toHaveText('Liegestütz');
  await page.goBack();
  await balance.getByText('Bewegungsausgleich prüfen', { exact: true }).click();
  await balance.getByText('Statt einer vorhandenen Übung einsetzen', { exact: true }).click();
  await expect(balance.getByText(/Rudern am Kabel ersetzen · geplante Dauer/)).toBeVisible();
  await balance.getByRole('button', { name: 'Rudern am Kabel durch Liegestütz ersetzen' }).click();
  await expect(page.locator('.tm-prescription h3')).toHaveText(['Liegestütz', 'Rudern sitzend']);
});
