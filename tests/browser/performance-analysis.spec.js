const { test, expect } = require('@playwright/test');

test.use({ viewport: { width: 390, height: 844 } });

test('records a reference result and explains the personal comparison range with its limits', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  let document = {
    plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null,
    programs: [], weeklyGoal: 0, history: [], performanceGoals: []
  };
  let revision = 1;
  await page.route('**/api/training-workspace', async route => {
    if (route.request().method() === 'PUT') {
      document = route.request().postDataJSON().document;
      revision++;
    }
    await route.fulfill({ json: { account: { admin: false }, revision, document } });
  });
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [] }));
  await page.route('**/api/training-workspace/goals/*/sensors', route => route.fulfill({ json: { activities: [], removed: [] } }));
  await page.goto('/verlauf');

  const analysis = page.getByRole('region', { name: 'Trainingsziele und Leistung' });
  await analysis.getByText('Referenzziel anlegen', { exact: true }).click();
  await analysis.getByRole('button', { name: 'Eigenen Test beschreiben' }).click();
  await analysis.getByLabel('Disziplin').selectOption('cycle');
  await analysis.getByRole('combobox', { name: 'Messgröße', exact: true }).selectOption('relativePower');
  await analysis.getByLabel('Ziel oder Testname').fill('Ergometertest');
  await analysis.getByLabel('Testvorgabe').fill('20 Minuten bei gleicher Geräteeinstellung');
  await analysis.getByLabel('Kleinste für dich relevante Änderung', { exact: false }).fill('0.2');
  await analysis.getByRole('button', { name: 'Referenzziel speichern' }).click();
  await analysis.getByText('Referenzmessung erfassen', { exact: true }).click();
  await analysis.getByLabel('Mittlere Leistung (W)').fill('280');
  await analysis.getByLabel('Körpergewicht (kg)').fill('70');
  await analysis.getByLabel('Zeit (s)', { exact: true }).fill('1200');
  await analysis.getByLabel('Vergleichsbedingungen (optional)').fill('Ergometer A, Stufe 4');
  await analysis.getByLabel('Schlaf vor dem Test').fill('6');
  await analysis.getByLabel('Trainingsblock (optional)').fill('Grundlagenblock');
  await analysis.getByRole('button', { name: 'Messung speichern' }).click();
  await expect(analysis.getByRole('status')).toContainText('Zu wenig Vergleichsdaten');

  const evidence = analysis.getByRole('region', { name: 'Letzter Leistungsnachweis' });
  await expect(evidence).toContainText('keinen Zeitraum');
  await evidence.getByText('Prüfzeitraum bearbeiten', { exact: true }).click();
  await evidence.getByLabel('Wie lange soll ein Test für dich aktuell bleiben?').fill('14');
  await evidence.getByRole('button', { name: 'Prüfzeitraum speichern' }).click();
  await expect(evidence).toContainText('belegt die Leistung bei dieser Testaufgabe');
  await expect.poll(() => document.performanceGoals[0]?.validForDays).toBe(14);

  await analysis.getByText('Auswertung mit Guide verstehen', { exact: true }).click();
  await analysis.getByText('Grenzwerte eintragen oder ändern', { exact: true }).click();
  await analysis.getByLabel('Messgröße für den Zielbereich').selectOption('sleep');
  await analysis.getByLabel('Akzeptabel ab').fill('6.5');
  await analysis.getByLabel('Zielbereich ab').fill('7');
  await analysis.getByLabel('Zielbereich bis').fill('8');
  await analysis.getByLabel('Akzeptabel bis').fill('9');
  await analysis.getByRole('button', { name: 'Grenzwerte speichern' }).click();
  await expect(analysis.getByText('Zu wenig laut persönlicher Untergrenze')).toBeVisible();
  await expect(analysis).toContainText('Zu wenig unter 6,5');
  await expect.poll(() => document.performanceGoals[0]?.records[0]?.values?.power).toBe(280);
  await expect.poll(() => document.performanceGoals[0]?.records[0]?.block).toBe('Grundlagenblock');
  await expect.poll(() => document.performanceGoals[0]?.ranges?.[0]?.minimum).toBe(6.5);

  await analysis.getByText('Intensitätszonen im Wochenverlauf', { exact: true }).click();
  await analysis.getByRole('combobox', { name: 'Messgröße für die Zonen' }).selectOption('power');
  await analysis.getByText('Zonen aus einem persönlichen Referenzwert berechnen', { exact: true }).click();
  const anchor = document.performanceGoals[0].records[0].id;
  await analysis.getByRole('combobox', { name: 'Referenzmessung für' }).selectOption(anchor);
  for (const [index, boundary] of [50, 60, 75, 90].entries()) {
    await analysis.getByLabel('Zone ' + (index + 2) + ' beginnt bei Prozent des Referenzwerts').fill(String(boundary));
  }
  await analysis.getByRole('button', { name: 'Berechnete Grenzen übernehmen' }).click();
  await analysis.getByRole('button', { name: 'Zonen speichern' }).click();
  await expect.poll(() => document.performanceGoals[0]?.zones?.limits).toEqual([140, 168, 210, 252]);

});

test('supports an additional endurance activity and uses its personal zones', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const ski = { id: 'catalog-212', name: 'Ski-Ergometer', measurement: 'cardio', requiredEquipment: ['Ski-Ergometer'] };
  const now = Date.now();
  let document = {
    plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null, programs: [], weeklyGoal: 0,
    history: [{
      startedAt: now - 1000000, finishedAt: now, name: ski.name, items: [{ ...ski, sets: 2 }],
      logs: [
        { name: ski.name, slot: '0:1', duration: 300, analysis: { kind: 'cardio', power: 170 } },
        { name: ski.name, slot: '0:2', duration: 300, analysis: { kind: 'cardio', power: 190 } }
      ]
    }],
    performanceGoals: []
  };
  await page.route('**/api/training-workspace', async route => {
    if (route.request().method() === 'PUT') document = route.request().postDataJSON().document;
    await route.fulfill({ json: { account: { admin: false }, revision: 1, document } });
  });
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [ski] }));
  await page.route('**/api/training-workspace/goals/*/sensors', route => route.fulfill({ json: { activities: [], removed: [] } }));
  await page.goto('/verlauf');

  const analysis = page.getByRole('region', { name: 'Trainingsziele und Leistung' });
  await analysis.getByText('Referenzziel anlegen', { exact: true }).click();
  await analysis.getByRole('button', { name: 'Eigenen Test beschreiben' }).click();
  await analysis.getByRole('combobox', { name: 'Disziplin', exact: true }).selectOption('endurance');
  await analysis.getByRole('combobox', { name: 'Messgröße', exact: true }).selectOption('power');
  await analysis.getByRole('combobox', { name: 'Vergleich der Abschnitte über' }).selectOption('power');
  await analysis.getByLabel('Für das neue Ziel relevante Übungen').selectOption(ski.id);
  await analysis.getByLabel('Ziel oder Testname').fill('Skilanglauf-Ergometer');
  await analysis.getByLabel('Testvorgabe').fill('Konstante Einstellung, 5 Minuten');
  await analysis.getByLabel('Kleinste für dich relevante Änderung').fill('5');
  await analysis.getByRole('button', { name: 'Referenzziel speichern' }).click();
  await analysis.getByText('Intensitätszonen im Wochenverlauf', { exact: true }).click();
  await analysis.getByRole('combobox', { name: 'Messgröße für die Zonen' }).selectOption('power');
  for (const [index, boundary] of [100, 140, 180, 220].entries()) {
    await analysis.getByLabel('Untergrenze Zone ' + (index + 2)).fill(String(boundary));
  }
  await analysis.getByRole('button', { name: 'Zonen speichern' }).click();
  await expect(analysis.getByText('Zone 3 · 5 min 0 s')).toBeVisible();
  await expect(analysis.getByText('Zone 4 · 5 min 0 s')).toBeVisible();
  await expect.poll(() => document.performanceGoals[0]?.exerciseIds).toEqual([ski.id]);
  await expect.poll(() => document.performanceGoals[0]?.zones?.limits).toEqual([100, 140, 180, 220]);
});

test('links a recorded training change to the matching post-block reference test', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const date = value => new Date(value + 'T12:00:00').getTime();
  const exercise = { id: 'catalog-302', name: 'Rudern am Kabel', movement: 'horizontal-pull', sets: 2, reps: 8, weight: 20 };
  const entry = {
    startedAt: date('2026-11-07') - 90000, finishedAt: date('2026-11-07'), name: exercise.name, items: [exercise],
    logs: [1, 2].map(position => ({ slot: '0:' + position, name: exercise.name, reps: 8, weight: 20, effort: 7 }))
  };
  const goal = {
    id: 'row', discipline: 'strength', name: 'Ruder-Test', metric: 'load', tolerance: 1, target: 22,
    protocol: 'Gleicher Zugweg und dasselbe Gerät',
    records: [
      { id: 'before', date: date('2026-11-01'), variant: 'Kabelzug', conditions: 'Gerät A', values: { load: 20 }, details: { standard: 'Fester Standard', motion: 'Gleicher Zugweg', device: 'Gerät A' }, extras: { reps: 8, reserve: 1 }, observation: '' },
      { id: 'after', date: date('2026-11-15'), variant: 'Kabelzug', conditions: 'Gerät A', values: { load: 22 }, details: { standard: 'Fester Standard', motion: 'Gleicher Zugweg', device: 'Gerät A' }, extras: { reps: 8, reserve: 1 }, observation: '' },
      { id: 'other', date: date('2026-11-29'), variant: 'Kabelzug', conditions: 'Gerät B', values: { load: 28 }, details: { standard: 'Fester Standard', motion: 'Gleicher Zugweg', device: 'Gerät B' }, extras: { reps: 8, reserve: 1 }, observation: '' }
    ]
  };
  let saved = {
    plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null, programs: [], weeklyGoal: 0,
    history: [entry], performanceGoals: [goal]
  };
  await page.route('**/api/training-workspace', async route => {
    if (route.request().method() === 'PUT') saved = route.request().postDataJSON().document;
    await route.fulfill({ json: { account: { admin: false }, revision: 1, document: saved } });
  });
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [exercise] }));
  await page.route('**/api/training-workspace/goals/*/sensors', route => route.fulfill({ json: { activities: [], removed: [] } }));
  await page.goto('/verlauf');

  const analysis = page.getByRole('region', { name: 'Trainingsziele und Leistung' });
  await analysis.getByText('Auswertung mit Guide verstehen', { exact: true }).click();
  await analysis.getByText('Trainingsänderung für den nächsten Block prüfen', { exact: true }).click();
  await analysis.getByRole('combobox', { name: 'Ausgangsmessung' }).selectOption('before');
  await analysis.getByRole('combobox', { name: 'Für das Ziel relevanter Trainingsreiz' }).selectOption('exercise:' + exercise.id);
  await analysis.getByLabel('Block beginnt am').fill('2026-11-02');
  await analysis.getByLabel('Vergleichstest ab').fill('2026-11-14');
  await analysis.getByLabel('Geplanter Umfang im Block').fill('2');
  await analysis.getByLabel('Beobachteter Engpass oder zu prüfende Erklärung').fill('Wenig Zugtraining');
  await analysis.getByLabel('Konkrete Änderung für diesen Block').fill('Zwei zusätzliche Rudersätze');
  await analysis.getByRole('button', { name: 'Blockprüfung speichern' }).click();
  await expect(analysis.getByText('Erfasst 2 / 2 Sätze', { exact: false })).toBeVisible();
  await expect(analysis.getByText('Referenztest 20 → 22 kg', { exact: false })).toBeVisible();
  await expect.poll(() => saved.performanceGoals[0]?.review?.focus).toBe('exercise:' + exercise.id);
});
