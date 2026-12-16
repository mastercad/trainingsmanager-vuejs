const { test, expect } = require('@playwright/test');

async function openTrainingConditions(page) {
  const summary = page.getByText('Ort, Zeit und Ausrüstung anpassen', { exact: true });
  if (!await summary.evaluate(element => element.parentElement.open)) await summary.click();
}


async function proposal(page, goal, place) {
  await page.goto('/einstieg');
  await page.getByLabel('Was möchtest du erreichen?').selectOption(goal);
  await openTrainingConditions(page);
  await page.getByLabel('Wo möchtest du trainieren?').selectOption(place);
  if (goal === 'endurance') await page.getByLabel('Wie viel Zeit hast du heute?').selectOption('15');
}

test('returning to a guided proposal keeps the guest result available for account transfer', async ({ page }) => {
  await proposal(page, 'strength', 'home');
  await page.getByRole('button', { name: 'Meine Einheit ansehen' }).click();
  await page.getByRole('button', { name: 'Vorschlag ohne Konto starten' }).click();
  await page.getByRole('button', { name: 'Satz erfassen' }).click();
  await page.getByRole('button', { name: 'Training verwalten' }).click();
  await page.getByRole('button', { name: 'Einheit vorzeitig abschließen' }).click();
  await page.getByRole('button', { name: 'Unvollständig speichern' }).click();
  await expect(page.getByRole('link', { name: 'Im Konto speichern' })).toBeVisible();
  await page.getByRole('button', { name: 'Zurück zu meinem Vorschlag' }).click();
  await expect(page).toHaveURL(/\/einstieg$/);
  await page.getByRole('button', { name: 'Vorschlag ohne Konto starten' }).click();
  await expect(page.getByText('Auf diesem Gerät zum Fortsetzen gespeichert')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Training verwalten' }).click();
  await page.getByRole('button', { name: 'Einheit verwerfen', exact: true }).click();
  const removed = page.waitForResponse(response => response.url().endsWith('/demo/aktiv') && response.request().method() === 'DELETE');
  await page.getByRole('button', { name: 'Einheit verwerfen', exact: true }).click();
  expect((await removed).ok()).toBe(true);
  await expect(page.getByRole('link', { name: 'Im Konto speichern' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('link', { name: 'Im Konto speichern' })).toBeVisible();
});

test('changing location invalidates a proposal and cancels the unavailable treadmill start', async ({ page }) => {
  await proposal(page, 'endurance', 'gym');
  await page.getByRole('checkbox', { name: 'Laufband', exact: true }).check();
  await page.getByRole('button', { name: 'Meine Einheit ansehen' }).click();
  await expect(page.getByRole('region', { name: 'Dein Trainingsvorschlag' })).toContainText('Gehen am Laufband');
  await openTrainingConditions(page);
  await page.getByLabel('Wo möchtest du trainieren?').selectOption('outdoors');
  await expect(page.getByRole('button', { name: 'Vorschlag ohne Konto starten' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Vorschlag aktualisieren' }).click();
  await expect(page.getByRole('region', { name: 'Dein Trainingsvorschlag' })).toContainText('Gehen auf ebener Strecke');
  await expect(page.getByRole('region', { name: 'Dein Trainingsvorschlag' })).not.toContainText('Gehen am Laufband');
});

test('a guest starting at the bottom of the mobile guidance lands on the first exercise', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await proposal(page, 'strength', 'home');
  await page.getByRole('button', { name: 'Meine Einheit ansehen' }).click();
  await page.getByRole('button', { name: 'Vorschlag ohne Konto starten' }).click();
  await expect(page.getByRole('region', { name: 'Vor dem ersten Durchgang' })).toBeInViewport();
  await expect(page.getByRole('heading', { name: 'Beckenheben' })).toBeFocused();
});

test('password recovery carries a local destination through the reset link and rejects an external one', async ({ page }) => {
  const destination = '/verlauf?beispiel=uebernehmen';
  let requestBody;
  await page.route('**/api/account/password/request', route => {
    requestBody = route.request().postDataJSON();
    return route.fulfill({ status: 202, json: {} });
  });
  await page.route('**/api/account/password/reset', route => route.fulfill({ json: {} }));
  await page.goto('/passwort-vergessen?redirect=' + encodeURIComponent(destination));
  await page.getByLabel('E-Mail').fill('sportler@example.test');
  await page.getByRole('button', { name: 'Link anfordern' }).click();
  await expect(page.getByRole('status')).toContainText('erhältst du einen Link');
  expect(requestBody.redirect).toBe(destination);

  await page.goto('/passwort-neu#token=test-token&redirect=' + encodeURIComponent(destination));
  await page.getByLabel('Neues Passwort', { exact: true }).fill('Sehr langes Test-Passwort');
  await page.getByLabel('Neues Passwort wiederholen').fill('Sehr langes Test-Passwort');
  await page.getByRole('button', { name: 'Passwort speichern' }).click();
  await page.getByRole('link', { name: 'Zur Anmeldung' }).click();
  expect(new URL(page.url()).searchParams.get('redirect')).toBe(destination);

  await page.goto('/passwort-neu#token=test-token&redirect=%2F%2Fexample.invalid');
  await page.getByRole('link', { name: 'Zur Anmeldung' }).click();
  expect(new URL(page.url()).searchParams.has('redirect')).toBe(false);
});

test('timed guest training announces transitions once and measures a gap by the clock', async ({ page }) => {
  await page.route('**/api/training-workspace/demo/aktiv', route => {
    const result = route.request().method() === 'PUT' ? route.request().postDataJSON() : null;
    return route.fulfill({ json: { result, completed: null } });
  });
  await page.clock.install();
  await proposal(page, 'endurance', 'outdoors');
  await page.getByRole('button', { name: 'Meine Einheit ansehen' }).click();
  await page.getByRole('button', { name: 'Vorschlag ohne Konto starten' }).click();
  const live = page.getByRole('region', { name: 'Trainingshinweis' });
  await page.getByRole('button', { name: 'Zeit starten' }).click();
  await expect(live).toHaveText('Der Timer läuft.');
  await page.clock.fastForward(7000);
  await expect(page.getByRole('timer')).toContainText('7 Sekunden');
  await expect(live).toHaveText('Der Timer läuft.');
  await page.clock.fastForward(893000);
  await expect(live).toHaveText('Die geplante Zeit ist erreicht.');
  await page.clock.fastForward(2000);
  await expect(live).toHaveText('Die geplante Zeit ist erreicht.');
  await page.getByRole('button', { name: 'Gemessene Zeit übernehmen' }).click();
  await expect(page.getByRole('button', { name: 'Durchgang erfassen' })).toBeVisible();
  await expect(page.getByText('Erfasste Dauer:', { exact: false })).toContainText('902 s');
});
