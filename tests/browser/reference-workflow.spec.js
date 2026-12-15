const { test, expect } = require('@playwright/test');

test('creates a guided reference, versions the protocol, corrects the measurement and records a warning', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  let saved = {
    plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null, programs: [], weeklyGoal: 0,
    history: [], performanceGoals: []
  };
  await page.route('**/api/training-workspace', async route => {
    if (route.request().method() === 'PUT') saved = route.request().postDataJSON().document;
    await route.fulfill({ json: { account: { admin: false }, revision: 1, document: saved } });
  });
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [] }));
  await page.route('**/api/training-workspace/goals/*/sensors', route => route.fulfill({ json: { activities: [], removed: [] } }));
  await page.goto('/verlauf');

  const analysis = page.getByRole('region', { name: 'Trainingsziele und Leistung' });
  await analysis.getByText('Referenzziel anlegen', { exact: true }).click();
  await analysis.getByRole('combobox', { name: 'Geführte Testvorlage' }).selectOption('walk');
  await analysis.getByRole('button', { name: 'Vorlage übernehmen' }).click();
  await expect(analysis.getByLabel('Ziel oder Testname')).toHaveValue('Feste Geh- oder Laufstrecke');
  await analysis.getByLabel('Kleinste für dich relevante Änderung').fill('12');
  await analysis.getByRole('button', { name: 'Referenzziel speichern' }).click();

  await analysis.getByText('Referenzmessung erfassen', { exact: true }).click();
  await analysis.getByLabel('Zeit (s)', { exact: true }).fill('900');
  await analysis.getByLabel('Strecke (m)', { exact: true }).fill('1500');
  await analysis.getByRole('button', { name: 'Messung speichern' }).click();

  await analysis.getByText('Testprotokoll ändern und frühere Fassungen ansehen', { exact: true }).click();
  await analysis.getByLabel('Neue Testvorgabe').fill('Neue Strecke, Zeitmessung mit Stoppuhr.');
  await analysis.getByRole('button', { name: 'Neue Fassung speichern' }).click();
  await expect(analysis.getByText('Fassung 2 · Neue Strecke, Zeitmessung mit Stoppuhr.', { exact: false })).toBeVisible();

  await analysis.getByText('Messwerte und Bedingungen', { exact: true }).click();
  await analysis.getByRole('button', { name: /Messung vom .* korrigieren/ }).click();
  await analysis.getByLabel('Zeit (s)', { exact: true }).fill('905');
  await analysis.getByRole('button', { name: 'Korrektur speichern' }).click();
  await expect(analysis.getByText('Änderungsverlauf (1)', { exact: true })).toBeVisible();

  await analysis.getByText('Auswertung mit Guide verstehen', { exact: true }).click();
  await analysis.getByText('Beschwerden, Erkrankung oder Abbruch erfassen', { exact: true }).click();
  await analysis.getByRole('combobox', { name: 'Gesundheitliche Beobachtung' }).selectOption('warning');
  await analysis.getByRole('button', { name: 'Beobachtung speichern' }).click();
  await expect(analysis.getByRole('status').filter({ hasText: 'keinen weiteren Belastungstest' })).toBeVisible();
  await expect.poll(() => saved.performanceGoals[0]?.records[0]?.values?.seconds).toBe(905);
  await expect.poll(() => saved.performanceGoals[0]?.checkIns?.[0]?.status).toBe('warning');
  expect(saved.performanceGoals[0].records[0].protocolVersion).toBe(1);

  await analysis.getByText('Trainerbericht exportieren', { exact: true }).click();
  const download = page.waitForEvent('download');
  await analysis.getByRole('button', { name: 'Trainerbericht als CSV herunterladen' }).click();
  await expect((await download).suggestedFilename()).toMatch(/^trainingsmanager-trainerbericht-.*\.csv$/);
});
