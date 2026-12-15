const { test, expect } = require('@playwright/test');

test.use({ viewport: { width: 390, height: 844 } });

test('anatomy opens by link and restores the filtered library on return', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: false }, revision: 1, document: {
      plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null,
      history: [], programs: [], weeklyGoal: 0
    }
  } }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [{
    id: 'catalog-53', name: 'Liegestütz', area: 'Brust', equipment: 'Ohne Geräte', style: 'Eigengewicht',
    muscles: [{ id: 42, name: 'Oberer Brustmuskel', level: 'primary' }]
  }] }));
  await page.route('**/api/training-workspace/muscles/42', route => route.fulfill({ json: {
    id: 42, name: 'Oberer Brustmuskel', seoLink: 'oberer-brustmuskel'
  } }));

  await page.goto('/uebungen');
  await page.getByRole('searchbox', { name: 'Suche' }).fill('Liegestütz');
  await page.getByRole('button', { name: 'Zu Hause' }).click();
  await page.getByText('Beanspruchte Muskeln', { exact: true }).click();
  await page.getByRole('link', { name: 'Oberer Brustmuskel' }).click();
  await expect(page.getByRole('heading', { name: 'Oberer Brustmuskel' })).toBeVisible();
  await expect(page.getByText('SEO-Link', { exact: true })).toHaveCount(0);
  await page.getByRole('link', { name: 'Zurück zu den Übungen' }).click();
  await expect(page.getByRole('searchbox', { name: 'Suche' })).toHaveValue('Liegestütz');
  await expect(page.getByRole('button', { name: 'Zu Hause', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('missing anatomy gives a return action instead of an empty card', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  await page.route('**/api/training-workspace/muscles/999999', route => route.fulfill({ status: 404, json: {} }));
  await page.goto('/muskeln/999999');
  await expect(page.getByRole('alert')).toHaveText('Dieser Muskel wurde nicht gefunden.');
  await expect(page.getByRole('link', { name: 'Zurück zu den Übungen' })).toHaveAttribute('href', '/uebungen');
});
