const { test, expect } = require('@playwright/test');
const { FitBaseType, FitEncoder } = require('fit-file-parser/encoder');

const tcx = `<?xml version="1.0"?>
<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">
<Activities><Activity Sport="Biking"><Lap StartTime="2026-03-01T10:00:00Z"><Track>
<Trackpoint><Time>2026-03-01T10:00:00Z</Time><Extensions><TPX xmlns="http://www.garmin.com/xmlschemas/ActivityExtension/v2"><Watts>190</Watts></TPX></Extensions></Trackpoint>
<Trackpoint><Time>2026-03-01T10:00:05Z</Time><Extensions><TPX xmlns="http://www.garmin.com/xmlschemas/ActivityExtension/v2"><Watts>200</Watts></TPX></Extensions></Trackpoint>
<Trackpoint><Time>2026-03-01T10:00:10Z</Time></Trackpoint>
</Track></Lap></Activity></Activities></TrainingCenterDatabase>`;

test('TCX sensor import evaluates an edited work interval and exports raw values with results', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  let document = {
    plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null,
    programs: [], weeklyGoal: 0, history: [], performanceGoals: [{
      id: 'cycling', discipline: 'cycle', metric: 'power', name: 'Radtest', protocol: 'Ergometer',
      tolerance: 5, target: null, records: [], zones: { metric: 'power', limits: [100, 150, 200, 250] }
    }]
  };
  let revision = 1;
  await page.route('**/api/training-workspace', async route => {
    if (route.request().method() === 'PUT') {
      document = route.request().postDataJSON().document;
      revision++;
    }
    await route.fulfill({ json: { account: { admin: false }, revision, document } });
  });
  let stored = [];
  let sensorRevision = 'initial';
  await page.route('**/api/training-workspace/goals/cycling/sensors', async route => {
    if (route.request().method() === 'PUT') {
      const { revision, updates, removed } = route.request().postDataJSON();
      expect(revision).toBe(sensorRevision);
      const changed = new Set([...removed, ...updates.map(activity => activity.id)]);
      stored = [...stored.filter(activity => !changed.has(activity.id)), ...updates];
      sensorRevision += '-next';
      await route.fulfill({ json: { revision: sensorRevision } });
    } else {
      await route.fulfill({ json: { revision: sensorRevision, activities: stored, removed: [] } });
    }
  });
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [] }));
  await page.goto('/verlauf');

  await page.getByText('Sensordaten und Intervallziele', { exact: true }).click();
  await page.getByLabel('Trainingsdatei auswählen').setInputFiles({
    name: 'ergometer.tcx', mimeType: 'application/xml', buffer: Buffer.from(tcx)
  });
  await expect(page.getByRole('region', { name: 'Zeit in Intensitätszonen aus Sensordaten' })).toContainText('Zone 3 · 0 min 5 s');
  await expect(page.getByRole('region', { name: 'Zeit in Intensitätszonen aus Sensordaten' })).toContainText('Zone 4 · 0 min 5 s');
  await page.getByText('Abschnitt 1 · Ohne Rolle', { exact: false }).click();
  await page.getByRole('button', { name: 'Abschnitt bearbeiten' }).click();
  await page.getByLabel('Abschnittstyp').selectOption('work');
  await page.getByLabel('Zielmessgröße', { exact: false }).selectOption('power');
  await page.getByLabel('Zieluntergrenze').fill('185');
  await page.getByLabel('Zielobergrenze').fill('210');
  await page.getByRole('button', { name: 'Abschnitt speichern' }).click();
  await expect(page.getByText('1 Belastungsabschnitte mit Sollwert', { exact: false })).toBeVisible();
  await expect.poll(() => stored[0]?.segments[0].kind).toBe('work');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Sensoreinheiten als CSV exportieren' }).click();
  expect((await downloadPromise).suggestedFilename()).toBe('trainingsmanager-sensordaten.csv');
  expect(document.performanceGoals[0].sensorActivities).toBeUndefined();
  await page.reload();
  await page.getByText('Sensordaten und Intervallziele', { exact: true }).click();
  await expect(page.getByText('1 Belastungsabschnitte mit Sollwert', { exact: false })).toBeVisible();


  const encoder = new FitEncoder();
  const start = Date.parse('2026-03-02T10:00:00Z');
  for (const [seconds, power] of [[0, 100], [5, 245], [10, 290]]) {
    encoder.writeMessage(20, [
      { number: 253, size: 4, baseType: FitBaseType.Uint32, value: FitEncoder.toFitTimestamp(new Date(start + seconds * 1000)) },
      { number: 7, size: 2, baseType: FitBaseType.Uint16, value: power }
    ]);
  }
  await page.getByLabel('Trainingsdatei auswählen').setInputFiles({
    name: 'ergometer.fit', mimeType: 'application/octet-stream', buffer: Buffer.from(encoder.close())
  });
  await expect(page.getByRole('region', { name: 'Zeit in Intensitätszonen aus Sensordaten' })).toContainText('Zone 2 · 0 min 5 s');
  await expect.poll(() => stored.map(activity => activity.source)).toEqual(['tcx', 'fit']);
});

test('manual interval references compare work sections, keep recovery separate and show targets', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  let document = {
    plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null,
    programs: [], weeklyGoal: 0, history: [], performanceGoals: [{
      id: 'cycling-manual', discipline: 'cycle', metric: 'power', name: 'Manueller Radtest',
      protocol: 'Ergometer', tolerance: 5, target: null, records: []
    }]
  };
  await page.route('**/api/training-workspace', async route => {
    if (route.request().method() === 'PUT') document = route.request().postDataJSON().document;
    await route.fulfill({ json: { account: { admin: false }, revision: 1, document } });
  });
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [] }));
  await page.route('**/api/training-workspace/goals/cycling-manual/sensors', route => route.fulfill({ json: { revision: '1', activities: [], removed: [] } }));
  await page.goto('/verlauf');

  const analysis = page.getByRole('region', { name: 'Trainingsziele und Leistung' });
  await analysis.getByText('Referenzmessung erfassen', { exact: true }).click();
  await analysis.getByLabel('Mittlere Leistung (W)', { exact: true }).fill('190');
  await analysis.getByLabel('Zeit (s)', { exact: true }).fill('120');
  await analysis.getByText('Sportartspezifische Messdaten ergänzen', { exact: true }).click();
  for (const [index, kind, power] of [[1, 'work', 200], [2, 'recovery', 0], [3, 'work', 180]]) {
    await analysis.getByRole('button', { name: 'Abschnitt hinzufügen' }).click();
    const section = analysis.getByRole('group', { name: 'Abschnitt ' + index, exact: true });
    await section.getByLabel('Art des Abschnitts').selectOption(kind);
    await section.getByLabel('Dauer (s)', { exact: true }).fill('60');
    await section.getByLabel('Mittlere Leistung (W)').fill(String(power));
    if (kind === 'work') {
      await section.getByLabel('Soll-Dauer (s, optional)').fill('60');
      await section.getByLabel('Untere Zielgrenze (W, optional)').fill('190');
      await section.getByLabel('Obere Zielgrenze (W, optional)').fill('210');
    }
  }
  await analysis.getByRole('button', { name: 'Messung speichern' }).click();
  await expect.poll(() => document.performanceGoals[0].records?.[0]?.sections?.length).toBe(3);
  await analysis.getByText('Messwerte und Bedingungen', { exact: true }).click();
  await analysis.getByText('Abschnittsvergleich', { exact: true }).click();
  await expect(analysis.getByText('Erholung · 60 s · 0 W', { exact: false })).toBeVisible();
  await expect(analysis.getByText('Mittelwert außerhalb des Zielbereichs', { exact: false })).toBeVisible();
  await expect(analysis.getByText('Veränderung vom ersten zum letzten gleich langen Belastungsabschnitt -10 %.', { exact: false })).toBeVisible();
});
