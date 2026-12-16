const { randomUUID } = require('node:crypto');
const { test, expect } = require('@playwright/test');

const origin = process.env.TRAINING_ADMIN_E2E_URL;
test.skip(!origin, 'Requires the isolated test server');
test.use({ baseURL: origin });

async function accepted(response) {
  expect(response.ok(), (await response.text()).slice(0, 1000)).toBe(true);
  return response.status() === 204 ? null : response.json();
}

test('normal interval training yields a persisted task-specific fitness finding with drilldown', async ({ page }) => {
  const marker = await page.request.get('/__training_e2e');
  expect(await marker.json()).toEqual({ isolated: true });
  const email = 'fitness-' + randomUUID() + '@example.com';
  const password = 'Testpassphrase für isolierte Browserprüfung 123';
  await accepted(await page.request.post('/api/account/register', { data: {
    firstName: 'Kai', lastName: 'Test', email,
    plainPassword: { first: password, second: password }
  } }));
  await page.goto('/login');
  await page.getByLabel('E-Mail').fill(email);
  await page.locator('[autocomplete="current-password"]').fill(password);
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);

  const token = await page.evaluate(() => localStorage.getItem('token'));
  const headers = { Authorization: 'Bearer ' + token, Accept: 'application/json' };
  const catalogue = await accepted(await page.request.get('/api/training-workspace/catalog', { headers }));
  const cardio = catalogue.find(exercise => !exercise.name.includes('Laufband'));
  expect(cardio).toBeTruthy();
  const item = { id: cardio.id, name: cardio.name, sets: 4, duration: 30, reps: null, weight: 0, rest: 0, measurement: 'cardio' };
  const now = Date.now();
  function entries(count) {
    return Array.from({ length: count }, (_, index) => ({
      slot: '0:' + (index + 1), name: item.name, reps: null, weight: 0, duration: 30,
      analysis: { kind: 'cardio', execution: 'Gleicher Aufbau', power: index === 1 ? 210 : 200,
        ...(index ? { restBefore: 43 } : {}) },
    }));
  }
  const session = { name: 'Heutiges Intervalltraining', startedAt: now - 360000,
    restUntil: null, skipped: [], items: [item], logs: entries(3) };
  const history = ['Vorige vergleichbare Einheit', 'Ältere Einheit'].map((name, index) => ({
    ...session, name, startedAt: now - (index + 1) * 86400000 - 360000,
    finishedAt: now - (index + 1) * 86400000, logs: entries(4)
  }));
  const { document, revision } = await accepted(await page.request.get('/api/training-workspace', { headers }));
  await accepted(await page.request.put('/api/training-workspace', { headers, data: { revision, document: { ...document, session, history } } }));

  await page.goto('/training');
  await page.getByRole('button', { name: 'Zeit starten' }).click();
  await page.getByRole('button', { name: 'Gemessene Zeit übernehmen' }).click();
  await page.getByText('Dauer manuell eintragen', { exact: true }).click();
  await page.getByLabel('Dauer (s)', { exact: true }).fill('30');
  await page.getByText('Weitere Angaben zum Durchgang', { exact: true }).click();
  await page.getByLabel('Mittlere Leistung (W, optional)').fill('205');
  await page.getByLabel('Strecke, Gerät oder Widerstandsstufe (optional)').fill('Gleicher Aufbau');
  await page.getByLabel('Tatsächliche Pause vor diesem Satz oder Durchgang (s, optional)').fill('43');
  await page.getByRole('button', { name: 'Durchgang erfassen' }).click();
  const saved = page.waitForResponse(response => response.request().method() === 'PUT'
    && response.url().endsWith('/api/training-workspace')
    && response.request().postDataJSON().document.session === null);
  await page.getByRole('button', { name: 'Einheit abschließen' }).click();
  await accepted(await saved);

  await page.goto('/verlauf');
  const panel = page.getByRole('region', { name: 'Dokumentierte Belastung' });
  await panel.getByText('Belastung und Belege ansehen').click();
  const fitness = panel.getByRole('region', { name: 'Leistung aus deinem Training' });
  await expect(fitness).toContainText('Wiederholte Belastung mit Schlusswerten im bisherigen Bereich');
  await expect(fitness).toContainText('In 3 Einheiten der letzten zwei Wochen hast du 4 Abschnitte');
  await expect(fitness).toContainText('43 s');
  await fitness.getByText('Einheiten zu diesem Befund öffnen', { exact: true }).click();
  await fitness.getByRole('button', { name: /Heutiges Intervalltraining/ }).click();
  await expect(panel.getByText(/Pause davor 43 s.*205 W/)).toBeVisible();
  const currentEntry = page.locator('.tm-history').filter({ has: page.getByRole('heading', { name: 'Heutiges Intervalltraining', exact: true }) });
  await currentEntry.getByText('Satzprotokoll korrigieren', { exact: true }).click();
  await currentEntry.getByRole('button', { name: 'Durchgang korrigieren' }).last().click();
  await currentEntry.getByLabel('Mittlere Leistung (W, optional)').fill('195');
  await currentEntry.getByRole('button', { name: 'Korrektur speichern' }).click();
  await expect(fitness).toContainText('Wiederholte Belastung mit wechselnder Schlussleistung');
  await fitness.getByText('Einheiten zu diesem Befund öffnen', { exact: true }).click();
  await fitness.getByRole('button', { name: /Heutiges Intervalltraining/ }).click();
  await expect(panel.getByText(/Pause davor 43 s.*195 W/)).toBeVisible();
});

test('goal-specific repetitions and movement phases survive a saved plan reload and a subsequent workout stop', async ({ page }) => {
  const email = 'prescription-' + randomUUID() + '@example.com';
  const password = 'Testpassphrase für isolierte Browserprüfung 123';
  await accepted(await page.request.post('/api/account/register', { data: {
    firstName: 'Kai', lastName: 'Test', email,
    plainPassword: { first: password, second: password }
  } }));
  await page.goto('/login');
  await page.getByLabel('E-Mail').fill(email);
  await page.locator('[autocomplete="current-password"]').fill(password);
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);

  const token = await page.evaluate(() => localStorage.getItem('token'));
  const headers = { Authorization: 'Bearer ' + token, Accept: 'application/json' };
  const catalogue = await accepted(await page.request.get('/api/training-workspace/catalog', { headers }));
  const exercise = catalogue.find(candidate => candidate.name === 'First Exercise');
  const strength = exercise.prescriptions.strength;
  const hypertrophy = exercise.prescriptions.hypertrophy;
  expect(strength.reps).not.toBe(hypertrophy.reps);
  const item = { id: exercise.id, name: exercise.name, weight: 0, ...strength };
  const program = { id: 'prescription-plan', name: 'Vorgaben prüfen', type: 'standard',
    units: [{ id: 'unit', name: 'Einheit', days: [1], items: [item] }] };
  const { document, revision } = await accepted(await page.request.get('/api/training-workspace', { headers }));
  await accepted(await page.request.put('/api/training-workspace', { headers,
    data: { revision, document: { ...document, programs: [program], activeProgramId: program.id } } }));
  await page.goto('/trainingsplaene?plan=prescription-plan');
  await page.getByRole('button', { name: 'Ziele', exact: true }).click();
  const goal = page.getByLabel('Trainingsziel für den Plan');
  await goal.selectOption('hypertrophy');
  await page.getByText('Vorgaben im bestehenden Plan aktualisieren').click();
  const saved = page.waitForResponse(response => response.ok() && response.url().endsWith('/api/training-workspace')
    && response.request().method() === 'PUT'
    && response.request().postDataJSON().document.programs[0].units[0].items[0].reps === hypertrophy.reps);
  await page.getByRole('button', { name: 'Zielvorgaben übernehmen', exact: true }).click();
  await saved;
  await page.reload();
  await expect(goal).toHaveValue('hypertrophy');
  await page.getByRole('button', { name: 'Trainingswoche', exact: true }).click();
  await page.getByText('Vorgaben ändern', { exact: true }).click();
  await expect(page.getByLabel('Vorgaben für ein Trainingsziel übernehmen')).toHaveCount(0);
  await expect(page.getByLabel('Wiederholungen', { exact: true })).toHaveValue(String(hypertrophy.reps));
  await expect(page.getByLabel('Senken (s)', { exact: true })).toHaveValue(String(hypertrophy.lower));

  await page.getByRole('button', { name: 'Training starten', exact: true }).click();
  await page.getByRole('button', { name: 'Satz erfassen' }).click();
  await page.getByRole('button', { name: 'Hilfe bei der Übung' }).click();
  await page.getByRole('button', { name: 'Wegen Beschwerden aufhören' }).click();
  const stopped = page.waitForResponse(response => response.url().endsWith('/api/training-workspace')
    && response.request().method() === 'PUT'
    && response.request().postDataJSON().document.history[0]?.feedback === 'stopped');
  await page.getByRole('button', { name: 'Ergebnis speichern und beenden' }).click();
  await accepted(await stopped);
  await page.reload();
  const review = page.getByRole('region', { name: 'Was jetzt sinnvoll ist' });
  await expect(review).toContainText('Wegen Beschwerden beendet');
  await review.getByRole('button', { name: 'Gespeicherte Einträge ansehen' }).click();
  await expect(page.locator('.tm-history').first()).toBeFocused();
  const stored = await accepted(await page.request.get('/api/training-workspace', { headers }));
  expect(stored.document.history[0]).toMatchObject({ feedback: 'stopped', incomplete: true, logs: [{ reps: hypertrophy.reps }] });

  await page.goto('/trainingsplaene?plan=prescription-plan');
  await page.getByRole('button', { name: 'Training starten', exact: true }).click();
  await page.getByRole('button', { name: 'Hilfe bei der Übung' }).click();
  await page.getByRole('button', { name: 'Wegen Beschwerden aufhören' }).click();
  const stoppedBeforeLogging = page.waitForResponse(response => response.url().endsWith('/api/training-workspace')
    && response.request().method() === 'PUT'
    && response.request().postDataJSON().document.history[0]?.feedback === 'stopped'
    && response.request().postDataJSON().document.history[0]?.logs.length === 0);
  await page.getByRole('button', { name: 'Ergebnis speichern und beenden' }).click();
  await accepted(await stoppedBeforeLogging);
  await page.reload();
  const reloaded = await accepted(await page.request.get('/api/training-workspace', { headers }));
  expect(reloaded.document.history[0]).toMatchObject({ feedback: 'stopped', incomplete: true, logs: [] });
});
