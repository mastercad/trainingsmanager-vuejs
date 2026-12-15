const { test, expect } = require('@playwright/test');

test('an entry-level workout previews duration and swaps a difficult exercise before starting', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const pushup = {
    id: 'catalog-12', name: 'Liegestütz', movement: 'horizontal-push', area: 'Brust',
    equipment: 'Ohne Geräte', requiredEquipment: [], style: 'Eigengewicht', easierVariant: 'Erhöhter Liegestütz'
  };
  const alternate = {
    id: 'catalog-13', name: 'Erhöhter Liegestütz', movement: 'horizontal-push', area: 'Brust',
    equipment: 'Flachbank', requiredEquipment: ['Flachbank'], style: 'Eigengewicht'
  };
  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: false }, revision: 1, document: {
      plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null,
      history: [], programs: [], weeklyGoal: 0
    }
  } }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [pushup, alternate] }));

  await page.goto('/training?start=beispiel');
  const preview = page.getByRole('region', { name: 'Beispiel-Einheit' });
  await expect(preview).toContainText('ca.');
  await expect(preview).toContainText('Ohne zusätzliche Ausrüstung');
  await preview.getByRole('button', { name: 'Erhöhter Liegestütz wählen' }).click();
  await expect(preview.getByRole('listitem')).toContainText('Erhöhter Liegestütz');
  await expect(preview).toContainText('Benötigt: Flachbank');
  await preview.getByRole('button', { name: 'Beispiel-Einheit starten' }).click();
  await expect(page.getByRole('heading', { name: 'Erhöhter Liegestütz', exact: true })).toBeVisible();
});

test('the published equipment-free example opens with the wall push-up and an illustrated preview', async ({ page }) => {
  await page.goto('/training?start=beispiel');
  const preview = page.getByRole('region', { name: 'Beispiel-Einheit' });
  const exercise = preview.getByRole('listitem').filter({ hasText: 'Wandliegestütz' });
  await expect(exercise).toBeVisible({ timeout: 5000 });
  await exercise.getByText('So geht die Übung', { exact: true }).click();
  await expect(exercise.locator('img')).toHaveCount(3);
});
