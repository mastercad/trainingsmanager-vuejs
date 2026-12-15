const { test, expect } = require('@playwright/test');

async function emptyWorkspace(page) {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: false }, revision: 1, document: {
      plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null,
      history: [], programs: [], weeklyGoal: 0
    }
  } }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [{
    id: 'catalog-12', name: 'Kniebeuge', area: 'Vorderer Oberschenkel', movement: 'knee-dominant',
    style: 'Eigengewicht', equipment: 'Ohne Geräte'
  }] }));
}

test('standard plan setup points directly to the exercises and days required for activation', async ({ page }) => {
  await emptyWorkspace(page);
  await page.goto('/trainingsplaene');
  await page.getByLabel('Planname').fill('Training zu Hause');
  await page.getByRole('button', { name: 'Plan erstellen' }).click();
  const setup = page.getByRole('region', { name: 'Plan einrichten' });
  await expect(setup).toContainText('Training zu Hause: Übungen hinzufügen');
  await expect(page.getByRole('button', { name: 'Plan aktivieren' })).toBeDisabled();
  await setup.getByRole('button', { name: 'Übungen hinzufügen' }).click();
  await expect(page.getByLabel('Übung hinzufügen', { exact: true })).toBeFocused();
  await page.getByLabel('Übung hinzufügen', { exact: true }).fill('Kniebeuge');
  await page.getByRole('button', { name: 'Kniebeuge hinzufügen', exact: true }).click();

  await expect(setup).toContainText('Training zu Hause: Trainingstage wählen');
  await setup.getByRole('button', { name: 'Trainingstage wählen' }).click();
  await expect(page.getByRole('checkbox', { name: 'Montag' })).toBeFocused();
  await page.getByRole('checkbox', { name: 'Montag' }).check();
  await expect(setup).toContainText('Plan prüfen');
  const review = page.getByRole('region', { name: 'Woche prüfen' });
  await expect(review).toBeVisible();
  await expect(review.getByRole('heading', { name: 'Montag' })).toBeVisible();
  await expect(review.getByText('Keine Einheit geplant').first()).toBeVisible();
  await review.getByRole('button', { name: 'Plan aktivieren' }).click();
  await expect(page.getByText('Aktiver Plan', { exact: true })).toBeVisible();
});

test('split templates give the units clear names and flag two units on the same day', async ({ page }) => {
  await emptyWorkspace(page);
  await page.goto('/trainingsplaene');
  await page.getByLabel('Planname').fill('Meine Woche');
  await page.getByRole('radio', { name: /Splitplan/ }).check();
  await page.getByLabel('Split-Vorlage').selectOption('upper-lower');
  await page.getByRole('button', { name: 'Plan erstellen' }).click();

  const units = page.locator('.tm-unit');
  await expect(units.locator('h2')).toHaveText(['Oberkörper', 'Unterkörper']);
  for (const unit of await units.all()) {
    await unit.getByText('Name und Trainingstage', { exact: true }).click();
    await unit.getByRole('checkbox', { name: 'Montag' }).check();
  }
  const week = page.getByRole('region', { name: 'Trainingswoche' });
  await expect(week).toContainText('Montag: 2 Einheiten');
  await week.getByRole('button', { name: 'Montag' }).click();
  await expect(week.getByRole('button', { name: 'Oberkörper bearbeiten' })).toBeVisible();
  await expect(week.getByRole('button', { name: 'Unterkörper bearbeiten' })).toBeVisible();
});

test('guidance previews time and the appropriate movement before creating a plan', async ({ page }) => {
  await emptyWorkspace(page);
  await page.goto('/trainingsplaene');
  await page.getByLabel('Planname').fill('Kurze Einheit');
  await page.getByText('Vorschlag nach Ziel und Zeit', { exact: true }).click();
  await page.getByLabel('Trainingsziel').selectOption('Oberkörper');
  await expect(page.locator('.tm-guided-preview').getByRole('status')).toContainText('keinen passenden Vorschlag');
  await expect(page.getByRole('button', { name: 'Plan erstellen' })).toBeDisabled();

  await page.getByLabel('Trainingsziel').selectOption('Unterkörper');
  await page.getByLabel('Zeit pro Einheit').selectOption('10');
  const preview = page.locator('.tm-guided-preview');
  await expect(preview).toContainText('einschließlich geplanter Pausen');
  await expect(preview).toContainText('Kniebeuge');
  await expect(preview).toContainText('Vorderer Oberschenkel');
  await page.getByRole('button', { name: 'Plan erstellen' }).click();
  await expect(page.locator('.tm-prescription h3')).toHaveText('Kniebeuge');
});

test('the library uses one target for all cards and links back to the updated unit', async ({ page }) => {
  await emptyWorkspace(page);
  await page.goto('/trainingsplaene');
  await page.getByLabel('Planname').fill('Training zu Hause');
  await page.getByRole('button', { name: 'Plan erstellen' }).click();
  await page.getByRole('link', { name: 'Übungsbibliothek' }).click();

  const target = page.getByRole('combobox', { name: 'Übungen hinzufügen zu' });
  await expect(target).toHaveCount(1);
  await expect(target.locator('option:checked')).toContainText('Training zu Hause');
  await expect(page.locator('.tm-exercise select')).toHaveCount(0);
  await page.locator('.tm-exercise').getByRole('button', { name: 'Hinzufügen' }).click();
  await expect(page.getByRole('status', { name: 'Letzte hinzugefügte Übung' })).toContainText('Kniebeuge');
  await page.getByRole('link', { name: 'Zur Einheit' }).click();
  await expect(page.locator('.tm-prescription h3')).toHaveText('Kniebeuge');
});
