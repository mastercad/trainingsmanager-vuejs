const { test, expect } = require('@playwright/test');

async function openTrainingConditions(page) {
  const summary = page.getByText('Ort, Zeit und Ausrüstung anpassen', { exact: true });
  if (!await summary.evaluate(element => element.parentElement.open)) await summary.click();
}


test('the guest starts the chosen proposal and sees preparation before recording', async ({ page }) => {
  await page.goto('/einstieg');
  await page.getByLabel('Was möchtest du erreichen?').selectOption('strength');
  await page.getByRole('button', { name: 'Meine Einheit ansehen' }).click();
  const proposal = page.getByRole('region', { name: 'Dein Trainingsvorschlag' });
  await expect(proposal.getByText('6 Wiederholungen').first()).toBeVisible();
  await proposal.getByRole('button', { name: 'Vorschlag ohne Konto starten' }).click();
  await expect(page.getByRole('region', { name: 'Vor dem ersten Durchgang' })).toBeVisible();
  await expect(page.getByText('Ziel 6 Wiederholungen', { exact: false })).toBeVisible();
  await expect(page.locator('.tm-record-actions')).not.toContainText('Wert beim Erfassen');
  const preparation = page.getByRole('region', { name: 'Vor dem ersten Durchgang' });
  await expect(preparation.getByRole('img')).toBeVisible();
  await expect(preparation.getByRole('img', { name: /Ausgangsposition/ })).toBeVisible();
  await page.getByRole('button', { name: 'Satz erfassen' }).click();
  await expect(page.getByText('Zuletzt erfasst', { exact: false })).toContainText('6 Wiederholungen');
  await page.getByRole('button', { name: 'Training verwalten' }).click();
  await page.getByRole('button', { name: 'Einheit vorzeitig abschließen' }).click();
  await page.getByRole('button', { name: 'Unvollständig speichern' }).click();
  await expect(page.getByRole('heading', { name: 'Training beendet', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Im Konto speichern' })).toBeVisible();
});

async function serveWorkspace(page, workspace, catalogue = []) {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  await page.route('**/api/training-workspace', async route => {
    if (route.request().method() === 'PUT') Object.assign(workspace, route.request().postDataJSON().document);
    await route.fulfill({ json: { account: { admin: false }, revision: 1, document: workspace } });
  });
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: catalogue }));
}

function emptyWorkspace(overrides = {}) {
  return { plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null,
    history: [], programs: [], weeklyGoal: 0, ...overrides };
}

test('the strength comparison shows all sets with load, reps and effort together', async ({ page }) => {
  const now = Date.now();
  const history = [8, 5, 3].map((reps, index) => ({
    name: 'Krafttraining ' + index, startedAt: now - index * 3600000 - 600000, finishedAt: now - index * 3600000 - 1000,
    items: [], skipped: [], logs: [
      { slot: '0:1', name: 'Bankdrücken', reps, weight: 80, effort: 8 },
      { slot: '0:2', name: 'Bankdrücken', reps: 6, weight: 75, effort: null }
    ]
  }));
  await serveWorkspace(page, emptyWorkspace({ history }));
  await page.goto('/verlauf');
  const comparison = page.getByRole('region', { name: 'Kraftsätze im Vergleich' });
  await expect(comparison).toContainText('80 kg × 5 Wiederholungen');
  await expect(comparison).toContainText('80 kg × 8 Wiederholungen');
  await expect(comparison.getByText('75 kg × 6 Wiederholungen')).toHaveCount(2);
  await expect(comparison.getByText('Anstrengung 8 von 10')).toHaveCount(2);
  await expect(comparison.getByText('Anstrengung ohne Angabe')).toHaveCount(2);
  await comparison.getByLabel('Zweite Einheit').selectOption(String(history[2].startedAt));
  await expect(comparison).toContainText('80 kg × 3 Wiederholungen');
  await expect(comparison).not.toContainText('80 kg × 5 Wiederholungen');
  await expect(comparison.getByRole('heading', { name: /Krafttraining 2/ })).toBeVisible();
});

test('a block keeps each week’s prescription and compares its scheduled workout with the result', async ({ page }) => {
  const exercise = { id: 'catalog-12', name: 'Bankdrücken', sets: 1, reps: 5, weight: 80, rest: 0 };
  const date = new Date();
  const program = { id: 'kraft', name: 'Kraftblock', type: 'standard', units: [
    { id: 'heben', name: 'Krafttraining', days: [date.getDay()], items: [exercise] }
  ] };
  const workspace = emptyWorkspace({ programs: [program], activeProgramId: program.id });
  await serveWorkspace(page, workspace, [exercise]);
  await page.goto('/trainingsplaene?plan=kraft');
  await page.getByRole('navigation', { name: 'Bereich des Trainingsplans' }).getByRole('button', { name: 'Trainingsblock', exact: true }).click();
  const block = page.getByRole('region', { name: 'Trainingsblock' });
  await block.getByRole('button', { name: 'Trainingsblock anlegen' }).click();
  await block.getByRole('button', { name: 'Woche 2', exact: false }).click();
  await block.getByText('Vorgaben ändern', { exact: true }).click();
  await block.getByLabel('Gewicht (kg)').fill('85');
  await block.getByText('Was ändert sich zur vorigen Woche?', { exact: true }).click();
  await expect(block.getByText('Bankdrücken: Gewicht (kg) 80 → 85', { exact: true })).toBeVisible();
  await block.getByRole('button', { name: 'Woche 1', exact: false }).click();
  await expect(block).toContainText('80 kg');
  await expect.poll(() => workspace.programs[0].block?.weeks[1].units[0].items[0].weight).toBe(85);
  await page.goto('/training');
  await page.getByRole('button', { name: 'Training starten', exact: true }).click();
  await page.getByText('Werte für diesen Satz ändern').click();
  await page.getByLabel('Wiederholungen', { exact: true }).fill('6');
  await page.getByRole('button', { name: 'Satz erfassen' }).click();
  await page.getByRole('button', { name: 'Einheit abschließen' }).click();
  const report = page.getByRole('region', { name: 'Trainingsblock im Verlauf' });
  await expect(report).toContainText('400 kg');
  await expect(report).toContainText('480 kg');
  await expect(report).toContainText('Abgeschlossen');
  await expect(report).toContainText('Noch nicht absolviert');
  await expect.poll(() => workspace.programs[0].block.weeks[1].units[0].items[0].weight).toBe(85);
});

test('a missed block session can be made up and remains linked to its original target', async ({ page }) => {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const localDate = [yesterday.getFullYear(), yesterday.getMonth() + 1, yesterday.getDate()]
    .map(value => String(value).padStart(2, '0')).join('-');
  const item = { id: 'catalog-12', name: 'Rotation halten', sets: 1, reps: null, duration: 30,
    weight: 0, rest: 0, measurement: 'time', targetPerSide: true };
  const unit = { id: 'rotation', name: 'Rotation', days: [yesterday.getDay()], items: [item] };
  const active = { id: 'active', name: 'Aktiver Block', type: 'standard', units: [unit],
    block: { start: localDate, weeks: [{ units: [unit] }, { units: [unit] }] } };
  const program = { ...active, id: 'separat', name: 'Zweiter Block' };
  const workspace = emptyWorkspace({ activeProgramId: active.id, programs: [active, program] });
  await serveWorkspace(page, workspace, [item]);
  await page.goto('/trainingsplaene?plan=separat');
  const editor = page.getByRole('region', { name: 'Trainingsblock' });
  await editor.getByRole('link', { name: 'Trainingsblock im Verlauf auswerten' }).click();
  await expect(page.getByLabel('Block auswählen')).toHaveValue('separat');
  await page.goto('/trainingsplaene?plan=separat');
  await editor.getByText('Termine in Woche 1', { exact: true }).click();
  await editor.getByRole('button', { name: 'Training nachholen' }).click();
  await page.getByText('Dauer manuell eintragen', { exact: true }).click();
  await page.getByLabel('Dauer für beide Seiten zusammen (s)').fill('60');
  await page.getByRole('button', { name: 'Durchgang erfassen' }).click();
  await page.getByRole('button', { name: 'Einheit abschließen' }).click();
  await page.getByLabel('Block auswählen').selectOption('separat');
  const report = page.getByRole('region', { name: 'Trainingsblock im Verlauf' });
  await report.getByText(/Rotation · Abgeschlossen/).click();
  await expect(report.locator('details[open]').getByText('Rotation halten · 1 × 30 s pro Seite')).toBeVisible();
  await expect(report.getByText('Rotation halten · 60 s für beide Seiten')).toBeVisible();
  await expect.poll(() => workspace.history[0]?.scheduledFor).toBe(localDate);
  expect(workspace.history[0]?.plannedItems[0].duration).toBe(30);
  await page.goto('/trainingsplaene?plan=separat');
  await editor.getByText('Termine in Woche 1', { exact: true }).click();
  await expect(editor.getByRole('button', { name: 'Training erneut starten' })).toBeVisible();
  await expect(editor.getByText('Abgeschlossen', { exact: true })).toBeVisible();
});

test('a guest timed proposal resumes on refresh and calls its result a Durchgang', async ({ page }) => {
  await page.goto('/einstieg');
  await page.getByLabel('Was möchtest du erreichen?').selectOption('endurance');
  await openTrainingConditions(page);
  await page.getByLabel('Wo möchtest du trainieren?').selectOption('outdoors');
  await page.getByLabel('Wie viel Zeit hast du heute?').selectOption('15');
  await page.getByRole('button', { name: 'Meine Einheit ansehen' }).click();
  await page.getByRole('button', { name: 'Vorschlag ohne Konto starten' }).click();
  await expect(page.locator('.tm-set-target')).toContainText('Ziel 15 Minuten');
  const storingTimer = page.waitForResponse(response => response.url().endsWith('/demo/aktiv') &&
    response.request().method() === 'PUT' && response.request().postDataJSON().guestIntervalStartedAt);
  await page.getByRole('button', { name: 'Zeit starten' }).click();
  expect((await storingTimer).ok()).toBe(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Gehen auf ebener Strecke' })).toBeVisible();
  await expect(page.getByRole('timer', { name: 'Durchgangszeit' })).toContainText('Ziel: 15 Minuten');
  await page.getByRole('button', { name: 'Gemessene Zeit übernehmen' }).click();
  await page.getByRole('button', { name: 'Durchgang erfassen' }).click();
  await expect(page.getByRole('button', { name: 'Einheit abschließen' })).toBeVisible();
  await page.getByRole('button', { name: 'Übungen dieser Einheit' }).click();
  await expect(page.getByText('Erfasste Durchgänge bearbeiten', { exact: true })).toBeVisible();
  await page.getByRole('dialog', { name: 'Übungen dieser Einheit' }).getByRole('button', { name: 'Zurück zum Training' }).click();
  await page.getByRole('button', { name: 'Einheit abschließen' }).click();
  await expect(page.getByText('1 Durchgang erfasst.', { exact: false })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Im Konto speichern' })).toBeVisible();
});

test('correcting an earlier timed result preserves the running interval', async ({ page }) => {
  const item = { id: 'catalog-12', name: 'Air Bike', sets: 2, reps: null, duration: 30,
    weight: 0, rest: 0, measurement: 'cardio' };
  const workspace = emptyWorkspace({ plan: { name: 'Zeittraining', items: [item] } });
  await serveWorkspace(page, workspace, [item]);
  await page.goto('/training');
  await page.getByRole('button', { name: 'Freies Training starten' }).click();
  await page.getByRole('button', { name: 'Zeit starten' }).click();
  await page.getByRole('button', { name: 'Gemessene Zeit übernehmen' }).click();
  await page.getByRole('button', { name: 'Durchgang erfassen' }).click();
  await page.getByRole('button', { name: 'Zeit starten' }).click();
  await page.getByRole('button', { name: 'Übungen dieser Einheit' }).click();
  await page.getByText('Erfasste Durchgänge bearbeiten', { exact: true }).click();
  await page.getByRole('button', { name: /korrigieren/i }).click();
  await page.getByLabel('Dauer korrigieren (s)').fill('13');
  await page.getByRole('button', { name: 'Korrektur speichern' }).click();
  await page.getByRole('dialog', { name: 'Übungen dieser Einheit' }).getByRole('button', { name: 'Zurück zum Training' }).click();
  await expect(page.getByRole('button', { name: 'Gemessene Zeit übernehmen' })).toBeVisible();
  await expect.poll(() => workspace.session?.logs[0]?.duration).toBe(13);
});

test('deleting a plan retains its completed block targets in the archive', async ({ page }) => {
  const item = { id: 'catalog-12', name: 'Bankdrücken', sets: 1, reps: 5, weight: 80, rest: 0 };
  const unit = { id: 'bank', name: 'Oberkörper', days: [1], items: [item] };
  const plan = { id: 'kraft', name: 'Kraftblock', type: 'standard', units: [unit],
    block: { start: '2026-03-30', weeks: [{ units: [unit] }, { units: [unit] }] } };
  const entry = {
    name: unit.name, programId: plan.id, unitId: unit.id, blockName: plan.name,
    blockStart: plan.block.start, scheduledFor: plan.block.start, startedAt: Date.now() - 15000, finishedAt: Date.now(),
    plannedItems: [item], items: [item], logs: [{ slot: '0:1', name: item.name, reps: 6, weight: 80, effort: 8 }], skipped: []
  };
  const workspace = emptyWorkspace({ programs: [plan], activeProgramId: plan.id, history: [entry] });
  await serveWorkspace(page, workspace, [item]);
  await page.goto('/trainingsplaene?plan=kraft');
  await page.getByText('Plan bearbeiten', { exact: true }).click();
  await page.locator('summary').getByText('Plan löschen', { exact: true }).click();
  await page.getByRole('button', { name: 'Plan löschen', exact: true }).click();
  await expect.poll(() => workspace.programs.length).toBe(0);
  await page.goto('/verlauf');
  const archive = page.getByRole('region', { name: 'Archivierte Blocktermine' });
  await archive.getByText(/Oberkörper · Abgeschlossen/).click();
  await expect(archive.getByText('Bankdrücken · 1 × 5 Wdh. · 80 kg')).toBeVisible();
  await expect(archive.getByText(/Bankdrücken · 6 Wdh. · 80 kg/)).toBeVisible();
});

test('a guest can finish a wholly skipped timed workout without supplying feedback', async ({ page }) => {
  await page.goto('/einstieg');
  await page.getByLabel('Was möchtest du erreichen?').selectOption('endurance');
  await openTrainingConditions(page);
  await page.getByLabel('Wo möchtest du trainieren?').selectOption('outdoors');
  await page.getByLabel('Wie viel Zeit hast du heute?').selectOption('15');
  await page.getByRole('button', { name: 'Meine Einheit ansehen' }).click();
  await page.getByRole('button', { name: 'Vorschlag ohne Konto starten' }).click();
  await page.getByRole('button', { name: 'Training verwalten' }).click();
  await page.getByRole('button', { name: 'Diese Übung überspringen' }).click();
  await page.getByRole('button', { name: 'Einheit abschließen' }).click();
  await expect(page.getByText('1 Durchgang wurde übersprungen.')).toBeVisible();
  await page.getByRole('button', { name: 'Unvollständig speichern' }).click();
  await expect(page.getByRole('heading', { name: 'Training beendet', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Im Konto speichern' })).toBeVisible();
});

test('the library adds an exercise to the selected block week and returns to that week', async ({ page }) => {
  const item = { id: 'catalog-12', name: 'Bankdrücken', sets: 1, reps: 5, weight: 80, rest: 0 };
  const alternative = { ...item, id: 'catalog-14', name: 'Rudern mit Kurzhantel' };
  const unit = { id: 'bank', name: 'Oberkörper', days: [1], items: [item] };
  const plan = { id: 'kraft', name: 'Kraftblock', type: 'standard', units: [unit],
    block: { start: '2026-03-30', weeks: [{ units: [unit] }, { units: [unit] }] } };
  const workspace = emptyWorkspace({ programs: [plan], activeProgramId: plan.id });
  await serveWorkspace(page, workspace, [item, alternative]);
  await page.goto('/trainingsplaene?plan=kraft&woche=2');
  const block = page.getByRole('region', { name: 'Trainingsblock' });
  await block.getByRole('link', { name: 'Übungsbibliothek für Oberkörper öffnen' }).click();
  await expect(page.getByLabel('Übungen hinzufügen zu').locator('option:checked')).toContainText('Woche 2');
  await page.locator('.tm-exercise').filter({ hasText: alternative.name }).getByRole('button', { name: 'Hinzufügen' }).click();
  await page.getByRole('link', { name: 'Zurück zum Trainingsplan' }).click();
  await expect(block.getByRole('button', { name: /Woche 2/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(block.locator('.tm-prescription h3')).toHaveText([item.name, alternative.name]);
  await expect.poll(() => workspace.programs[0].block.weeks[1].units[0].items).toHaveLength(2);
  expect(workspace.programs[0].block.weeks[0].units[0].items).toHaveLength(1);
  expect(workspace.programs[0].units[0].items).toHaveLength(1);

  await page.goto('/training');
  await page.getByText('Gespeicherten Plan übernehmen', { exact: true }).click();
  await page.getByLabel('Gespeicherte Einheit').selectOption({ label: 'Kraftblock – Woche 2 – Oberkörper' });
  await expect(page.getByRole('region', { name: 'Vorschau der gespeicherten Einheit' })).toContainText(alternative.name);
  await page.getByRole('button', { name: 'Einheit übernehmen' }).click();
  await expect(page.locator('.tm-plan .tm-prescription h3')).toHaveText([item.name, alternative.name]);
});

test('a beginner can stop a planned training after the first set and see the saved reason and protocol', async ({ page }) => {
  const item = { id: 'catalog-12', name: 'Kniebeuge', description: 'Stelle beide Füße auf und beuge Knie und Hüfte.', sets: 2, reps: 8, weight: 0, rest: 0 };
  const id = 'stop-plan';
  const unit = { id: 'unit', name: 'Mein Training', days: [new Date().getDay()], items: [item] };
  const workspace = emptyWorkspace({ activeProgramId: id, programs: [{ id, name: 'Mein Plan', type: 'standard', units: [unit] }] });
  await serveWorkspace(page, workspace, [item]);
  await page.goto('/training');
  await page.getByRole('button', { name: 'Training starten', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Vor dem ersten Durchgang' })).toContainText('Stelle beide Füße auf');
  await page.getByRole('button', { name: 'Satz erfassen' }).click();
  await page.getByRole('button', { name: 'Hilfe bei der Übung' }).click();
  await page.getByRole('button', { name: 'Wegen Beschwerden aufhören' }).click();
  const dialog = page.getByRole('dialog', { name: 'Training wegen Beschwerden beenden?' });
  await dialog.getByRole('button', { name: 'Ergebnis speichern und beenden' }).click();
  await expect(page).toHaveURL(/\/verlauf\?plan=stop-plan/);
  const review = page.getByRole('region', { name: 'Was jetzt sinnvoll ist' });
  await expect(review).toContainText('Wegen Beschwerden beendet');
  await review.getByRole('button', { name: 'Gespeicherte Einträge ansehen' }).click();
  await expect(page.locator('.tm-history').first()).toBeFocused();
  await expect.poll(() => workspace.history[0]).toMatchObject({ feedback: 'stopped', incomplete: true, logs: [{ reps: 8 }] });
});
