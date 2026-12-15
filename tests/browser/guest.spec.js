const { test, expect } = require('@playwright/test');

test('guests can read a sample movement and see a clear path to the full library', async ({ page }) => {
  await page.goto('/uebungen');
  const exercise = page.locator('.tm-exercise').first();
  await expect(exercise).toBeVisible();
  await exercise.getByText('Ausführung', { exact: true }).click();
  await expect(exercise.getByText('Schritt für Schritt')).toBeVisible();
  await expect(page.getByRole('searchbox')).toHaveCount(0);
  await page.getByRole('link', { name: 'Anmelden und alle Übungen durchsuchen' }).click();
  expect(new URL(page.url()).searchParams.get('redirect')).toBe('/uebungen');
});

test('guests can preview training without seeing an empty plan or editable controls', async ({ page }) => {
  await page.goto('/training');
  await expect(page.getByRole('heading', { name: 'Beispiel-Einheit ohne Geräte' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Beispiel-Einheit' }).getByRole('listitem')).toHaveCount(3);
  await expect(page.getByText('Freies Training', { exact: true })).toHaveCount(0);
  await page.getByRole('link', { name: 'Anmelden und Training starten' }).click();
  expect(new URL(page.url()).searchParams.get('redirect')).toBe('/training?start=beispiel');
});

for (const [path, action] of [
  ['/trainingsplaene', 'Anmelden und Trainingspläne öffnen'],
  ['/verlauf', 'Anmelden und Verlauf öffnen']
]) {
  test('guest destination stays intact for ' + path, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('combobox')).toHaveCount(0);
    await page.getByRole('link', { name: action }).click();
    expect(new URL(page.url()).searchParams.get('redirect')).toBe(path);
  });
}

test('a guest can retry after the public example catalogue fails to load', async ({ page }) => {
  let failed = false;
  await page.route('**/api/training-workspace/starters', route => {
    if (failed) return route.continue();
    failed = true;
    return route.fulfill({ status: 500, json: {} });
  });

  await page.goto('/training');
  await expect(page.getByRole('alert')).toContainText('konnte nicht geladen werden');
  await page.getByRole('button', { name: 'Erneut laden' }).click();
  await expect(page.getByRole('region', { name: 'Beispiel-Einheit' }).getByRole('listitem')).toHaveCount(3);
});

test('a guest can finish an example and decide whether to save it to an account', async ({ page }) => {
  const example = { id: 'catalog-12', name: 'Wandliegestütz', movement: 'horizontal-push', area: 'Brust',
    equipment: 'Ohne Geräte', requiredEquipment: [], style: 'Eigengewicht', description: 'Stell dich vor die Wand.' };
  await page.route('**/api/training-workspace/starters', route => route.fulfill({ json: [example] }));
  await page.goto('/training');
  await page.getByRole('button', { name: 'Beispiel ohne Konto starten' }).click();
  await expect(page.getByRole('heading', { name: 'Wandliegestütz' })).toBeVisible();
  await page.getByRole('button', { name: 'Satz erfassen' }).click();
  await page.getByRole('button', { name: 'Einheit abschließen' }).click();
  await expect(page.getByRole('heading', { name: 'Beispiel abgeschlossen' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Im Konto speichern' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Beispiel abgeschlossen' })).toBeVisible();
  await page.getByRole('link', { name: 'Im Konto speichern' }).click();
  expect(new URL(page.url()).searchParams.get('redirect')).toBe('/verlauf?beispiel=uebernehmen');
  await page.route('**/api/login_check', route => route.fulfill({ json: { token: 'test.token', refresh_token: 'refresh' } }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [example] }));
  let failed = false;
  const document = { plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null, history: [], programs: [], weeklyGoal: 0 };
  await page.route('**/api/training-workspace', route => {
    if (route.request().method() === 'PUT') {
      if (!failed) {
        failed = true;
        return route.fulfill({ status: 503, json: {} });
      }
      Object.assign(document, route.request().postDataJSON().document);
    }
    return route.fulfill({ json: { account: { admin: false }, revision: 1, document } });
  });
  await page.getByLabel('E-Mail').fill('beispiel@example.test');
  await page.locator('[autocomplete="current-password"]').fill('Beispielpasswort');
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await page.getByRole('button', { name: 'Speichern erneut versuchen' }).click();
  await expect(page.getByText('Dein Beispieltraining wurde im Verlauf gespeichert.')).toBeVisible();
  expect(document.history).toHaveLength(1);
  expect(document.history[0].logs).toHaveLength(1);
});
