const { test, expect } = require('@playwright/test');

test.use({ viewport: { width: 390, height: 844 } });

test('instruction steps retain the exercise preview and provide a direct route to an easier variant', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: false }, revision: 1, document: {
      plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null,
      history: [], programs: [], weeklyGoal: 0
    }
  } }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [{
    id: 'catalog-53', name: 'Liegestütz', movement: 'horizontal-push', area: 'Brust',
    equipment: 'Ohne Geräte', style: 'Eigengewicht', easierVariant: 'Erhöhter Liegestütz',
    description: 'Den Brustkorb absenken und mit beiden Händen wieder hochdrücken.',
    previewPicturePath: '/images/content/instructions/liegestuetz/01-start.webp'
  }, {
    id: 'catalog-54', name: 'Erhöhter Liegestütz', area: 'Brust', equipment: 'Flachbank', style: 'Eigengewicht'
  }] }));

  await page.goto('/uebungen');
  await page.getByRole('button', { name: 'Zu Hause' }).click();
  const exercise = page.locator('.tm-exercise').filter({ has: page.getByRole('heading', { name: 'Liegestütz', exact: true }) });
  const image = exercise.locator('.tm-exercise-demo');
  await expect(image).toBeVisible();
  await exercise.getByText('Ausführung', { exact: true }).click();
  await expect(image).toBeVisible();
  const steps = exercise.locator('.exercise-instructions-steps li');
  await expect(steps).toHaveCount(3);
  await expect(steps.nth(1)).toContainText('Den Brustkorb absenken');
  await exercise.getByRole('link', { name: 'Leichtere Variante: Erhöhter Liegestütz' }).click();
  await expect(page.locator('.tm-exercise h3')).toHaveText('Erhöhter Liegestütz');
});

test('equipment separates optional items, shows the configured setup and links a matching alternative', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: false }, revision: 1, document: {
      plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null,
      history: [], programs: [], weeklyGoal: 0
    }
  } }));
  const muscles = [{ id: 1, name: 'Brustmuskel', level: 'primary' }];
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [{
    id: 'catalog-55', name: 'Brustpresse sitzend', movement: 'horizontal-push', area: 'Brust',
    equipment: 'Brustpresse, Trainingsmatte', requiredEquipment: ['Brustpresse'], optionalEquipment: ['Trainingsmatte'],
    style: 'Krafttraining', muscles,
    deviceSettings: [{ device: 'Brustpresse', name: 'Sitzhöhe', value: 'Griffe auf Brusthöhe' }]
  }, {
    id: 'catalog-56', name: 'Liegestütz', movement: 'horizontal-push', area: 'Brust',
    equipment: 'Ohne Geräte', requiredEquipment: [], style: 'Eigengewicht', muscles
  }] }));

  await page.goto('/uebungen?suche=Brustpresse');
  const equipment = page.locator('.tm-exercise-equipment');
  await page.getByText('Ausführung', { exact: true }).click();
  await expect(equipment).toContainText('BenötigtBrustpresse');
  await expect(equipment).toContainText('OptionalTrainingsmatte');
  await equipment.getByText('Gerät einstellen', { exact: true }).click();
  await expect(equipment.getByText('Griffe auf Brusthöhe')).toBeVisible();
  await equipment.getByText('Passende Übungen mit anderer Ausrüstung', { exact: true }).click();
  await equipment.getByRole('link', { name: 'Liegestütz' }).click();
  await expect(page.locator('.tm-exercise h3')).toHaveText('Liegestütz');
});
