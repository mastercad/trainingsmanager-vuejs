const { test, expect } = require('@playwright/test');

test.use({ viewport: { width: 390, height: 844 } });

test('the mobile library supports intent, individual filters, empty results and more results', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: false }, revision: 1, document: {
      plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null,
      history: [], programs: [], weeklyGoal: 0
    }
  } }));
  const items = Array.from({ length: 28 }, (_, index) => ({
    id: 'catalog-' + index,
    name: 'Eigengewichtübung ' + (index + 1),
    area: 'Rumpf', style: 'Eigengewicht', equipment: 'Trainingsmatte', setupPosition: index === 0 ? 'standing' : 'floor'
  }));
  items.push({
    id: 'catalog-29', name: 'Rudern mit Kurzhantel', area: 'Breiter Rücken', style: 'Krafttraining',
    equipment: 'Flachbank, Kurzhantel'
  });
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: items }));
  await page.goto('/uebungen');

  await expect(page.getByRole('region', { name: 'Übungen filtern' }).getByRole('status')).toHaveText('29 Übungen');
  await expect(page.locator('.tm-exercise')).toHaveCount(24);
  await page.getByRole('button', { name: 'Weitere Übungen anzeigen' }).click();
  await expect(page.locator('.tm-exercise')).toHaveCount(29);

  await page.getByRole('button', { name: 'Mit Kurzhanteln' }).click();
  await expect(page.locator('.tm-exercise h3')).toHaveText('Rudern mit Kurzhantel');
  await expect(page.getByRole('button', { name: 'Ausrüstung: Alle Geräte' })).toBeHidden();
  await page.getByRole('button', { name: 'Weitere Filter' }).click();
  await page.getByRole('button', { name: 'Ausrüstung: Alle Geräte' }).click();
  await page.getByRole('searchbox', { name: 'Ausrüstung durchsuchen' }).fill('flachbank');
  await page.getByRole('button', { name: 'Flachbank', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Flachbank entfernen' })).toBeVisible();

  await page.getByRole('searchbox', { name: 'Suche' }).fill('ohne Treffer');
  await expect(page.getByText('Keine Übungen für diese Filter gefunden.')).toBeVisible();
  await page.getByRole('button', { name: 'Alle Filter zurücksetzen' }).click();
  await expect(page.getByRole('region', { name: 'Übungen filtern' }).getByRole('status')).toHaveText('29 Übungen');
  await expect(page.locator('.tm-exercise')).toHaveCount(24);

  const equipmentFree = page.getByRole('button', { name: 'Ohne Geräte', exact: true });
  const standing = page.getByRole('button', { name: 'Im Stehen', exact: true });
  await equipmentFree.click();
  await standing.click();
  await expect(equipmentFree).toHaveAttribute('aria-pressed', 'true');
  await expect(standing).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.tm-exercise h3')).toHaveText('Eigengewichtübung 1');
  await expect(page).toHaveURL(/ziel=equipmentFree(?:%2C|,)standing/);
  await page.reload();
  await expect(equipmentFree).toHaveAttribute('aria-pressed', 'true');
  await expect(standing).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Mit Kurzhanteln', exact: true }).click();
  await expect(page.getByText('Keine Übungen für diese Filter gefunden.')).toBeVisible();
  await page.getByRole('button', { name: 'Mit Kurzhanteln entfernen' }).click();
  await expect(page.locator('.tm-exercise h3')).toHaveText('Eigengewichtübung 1');
  await standing.click();
  await expect(equipmentFree).toHaveAttribute('aria-pressed', 'true');
  await expect(standing).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('region', { name: 'Übungen filtern' }).getByRole('status')).toHaveText('28 Übungen');
});

test('opening instructions keeps the exercise image in place and failed images retain a readable card', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: false }, revision: 1, document: {
      plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null,
      history: [], programs: [], weeklyGoal: 0
    }
  } }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [
    { id: 'catalog-81', name: 'Beckenheben', area: 'Gesäß', description: 'Hebe das Becken an.',
      previewPicturePath: '/images/content/instructions/beckenheben/01-start.webp' },
    { id: 'catalog-82', name: 'Kniebeuge', area: 'Beine', description: 'Beuge die Knie.',
      previewPicturePath: '/images/content/fehlendes-testbild.webp' }
  ] }));
  await page.route('**/images/content/fehlendes-testbild.webp', route => route.fulfill({ status: 404 }));
  await page.goto('/uebungen');

  const illustrated = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Beckenheben', exact: true }) });
  const image = illustrated.locator('img.tm-exercise-demo');
  await expect.poll(() => image.evaluate(node => node.naturalWidth)).toBeGreaterThan(0);
  const position = await image.evaluate(node => node.getBoundingClientRect().top + window.scrollY);
  await illustrated.locator('summary').filter({ hasText: /^Ausführung$/ }).click();
  await expect(image).toBeVisible();
  expect(await image.evaluate(node => node.getBoundingClientRect().top + window.scrollY)).toBe(position);
  await expect(illustrated.getByRole('heading', { name: 'Wie führe ich sie aus?' })).toBeVisible();

  const missing = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Kniebeuge', exact: true }) });
  const failedImage = missing.locator('img.tm-exercise-demo');
  await expect(failedImage).toHaveCount(1);
  await expect(failedImage).toBeHidden();
  await expect(missing.locator('.tm-exercise-fallback')).toBeVisible();
  await expect(missing.getByRole('button', { name: 'Hinzufügen' })).toBeVisible();
});
