const { test, expect } = require('@playwright/test');

test.use({ viewport: { width: 390, height: 844 } });

test('recording stays reachable while viewing instructions and accepts changed values', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const workout = {
    name: 'Training', startedAt: Date.now() - 15000, restUntil: null, logs: [], skipped: [],
    items: [{ id: 'catalog-12', name: 'Beckenheben', area: 'Gesäß', equipment: 'Trainingsmatte',
      style: 'Eigengewicht', sets: 2, reps: 8, weight: 0, rest: 60,
      description: 'Die Hüfte kontrolliert anheben.', previewPicturePath: '/images/content/instructions/beckenheben/01-start.webp' }]
  };
  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: false }, revision: 1, document: {
      plan: { name: 'Mein Training', items: [] }, session: workout, activeProgramId: null,
      history: [], programs: [], weeklyGoal: 0
    }
  } }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: workout.items }));
  await page.goto('/training');
  const log = page.getByRole('button', { name: 'Satz erfassen' });
  await expect(log).toBeInViewport();
  const preview = page.getByRole('region', { name: 'Vor dem ersten Durchgang', exact: true })
    .getByRole('img', { name: 'Beckenheben – Ausgangsposition' });
  await expect(preview).toBeVisible();
  await page.getByRole('button', { name: 'Ausführung und Hinweise', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Schritt für Schritt' })).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Ausführung und Hinweise' })).toBeVisible();
  await page.getByRole('button', { name: 'Zurück zum Training' }).click();
  await expect(log).toBeInViewport();
  await expect(preview).toBeVisible();
  const bottomNav = page.getByRole('navigation', { name: 'Hauptnavigation' });
  const [action, navigation] = await Promise.all([log.boundingBox(), bottomNav.boundingBox()]);
  expect(action.y + action.height).toBeLessThanOrEqual(navigation.y);
  await page.getByText('Werte für diesen Satz ändern', { exact: true }).click();
  await page.getByLabel('Wiederholungen', { exact: true }).fill('6');
  await expect(page.locator('.tm-record-actions')).toContainText('Wert beim Erfassen: 6');
  await log.click();
  await expect(page.getByText('1 von 2 Sätzen erfasst', { exact: true })).toBeVisible();
  await expect(page.getByText('Pause läuft', { exact: true })).toBeVisible();
  const announcement = page.getByRole('region', { name: 'Trainingshinweis' });
  await expect(announcement).toContainText('Pause begonnen');
  await expect(page.getByRole('button', { name: 'Pause beenden' })).toBeFocused();
  await page.getByRole('button', { name: 'Pause beenden' }).click();
  await expect(announcement).toContainText('Pause beendet');
  await expect(log).toBeFocused();

  await page.getByRole('button', { name: 'Training verwalten' }).click();
  await page.getByRole('button', { name: 'Letzten Satz zurücknehmen' }).click();
  await expect(page.getByText('0 von 2 Sätzen erfasst', { exact: true })).toBeVisible();
});

test('cardio records seconds and optional metres and never displays repetitions', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  await page.clock.install();
  const workout = {
    name: 'Intervalle', startedAt: Date.now() - 15000, restUntil: null, logs: [], skipped: [],
    items: [{ id: 'catalog-12', name: 'Air-Bike-Intervalle', area: 'Allgemein', equipment: 'Air Bike',
      style: 'Ausdauer', measurement: 'cardio', sets: 2, reps: null, duration: 30, distance: null, weight: 0, rest: 60 }]
  };
  let saved;
  await page.route('**/api/training-workspace', route => {
    if (route.request().method() === 'PUT') saved = route.request().postDataJSON().document;
    return route.fulfill({ json: {
      account: { admin: false }, revision: 1, document: {
        plan: { name: 'Mein Training', items: [] }, session: workout, activeProgramId: null,
        history: [], programs: [], weeklyGoal: 0
      }
    } });
  });
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: workout.items }));
  await page.goto('/training');
  await expect(page.locator('.tm-set-target')).toContainText('Ziel 30 s');
  await expect(page.locator('.tm-record-actions')).not.toContainText('Wdh.');
  await page.getByRole('button', { name: 'Zeit starten' }).click();
  await expect(page.getByText('Zeit:', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Gemessene Zeit übernehmen' }).click();
  await page.getByText('Dauer manuell eintragen', { exact: true }).click();
  await page.getByLabel('Dauer (s)', { exact: true }).fill('26');
  await page.getByText('Weitere Angaben zum Durchgang', { exact: true }).click();
  await page.getByLabel('Strecke (m), optional', { exact: true }).fill('82.5');
  await page.getByRole('button', { name: 'Durchgang erfassen' }).click();
  await expect.poll(() => saved?.session?.logs[0]).toMatchObject({ reps: null, duration: 26, distance: 82.5 });
  await page.clock.fastForward(42000);
  await page.getByRole('button', { name: 'Pause beenden' }).click();
  await page.getByRole('button', { name: 'Zeit starten' }).click();
  await page.clock.fastForward(30000);
  await page.getByRole('button', { name: 'Gemessene Zeit übernehmen' }).click();
  const pause = page.getByLabel('Tatsächliche Pause vor diesem Satz oder Durchgang (s, optional)');
  if (!(await pause.isVisible())) await page.getByText('Weitere Angaben zum Durchgang', { exact: true }).click();
  expect(Number(await pause.inputValue())).toBeGreaterThanOrEqual(42);
  expect(Number(await pause.inputValue())).toBeLessThan(60);
  await pause.fill('43');
  await page.getByRole('button', { name: 'Durchgang erfassen' }).click();
  await expect.poll(() => saved?.session?.logs[1]?.analysis.restBefore).toBe(43);
});

test('treadmill records chronological settings, blocks invalid offsets and shows them after reload', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const treadmill = { id: 'catalog-12', name: 'Gehen am Laufband', measurement: 'cardio', requiredEquipment: ['Laufband'],
    sets: 1, duration: 60, reps: null, weight: 0, rest: 0,
    deviceSettings: [{ device: 'Laufband', name: 'Geschwindigkeit (km/h)', value: '3,5' }] };
  const document = { plan: { name: 'Mein Training', items: [] }, activeProgramId: null, history: [], programs: [], weeklyGoal: 0,
    session: { name: 'Begleitetes Training', guided: true, logs: [], skipped: [], startedAt: Date.now() - 15000,
      restUntil: null, items: [treadmill] } };
  await page.route('**/api/training-workspace', route => {
    if (route.request().method() === 'PUT') Object.assign(document, route.request().postDataJSON().document);
    return route.fulfill({ json: { account: { admin: false }, revision: 1, document } });
  });
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [treadmill] }));
  await page.goto('/training');
  await expect(page.getByText(/Stopptaste am Laufband/)).toBeVisible();
  const record = page.getByRole('button', { name: 'Durchgang erfassen' });
  await expect(page.getByRole('button', { name: 'Zeit starten' })).toBeVisible();
  await expect(record).toHaveCount(0);
  await expect(page.getByLabel('Tatsächliche Dauer (Sekunden)')).not.toBeVisible();
  await expect(page.getByLabel('Geschwindigkeit (km/h)')).not.toBeVisible();
  await expect(page.getByRole('heading', { name: 'Durchgang starten' })).toBeVisible();
  await expect(page.getByText('Wie war die Belastung bei diesem Satz?')).toHaveCount(0);
  await page.getByText('Dauer manuell eintragen', { exact: true }).click();
  await page.getByLabel('Tatsächliche Dauer (Sekunden)').fill('60');
  await expect(page.getByLabel('Geschwindigkeit (km/h)').first()).toHaveValue('3.5');
  await page.getByRole('button', { name: 'Wechsel von Tempo oder Steigung eintragen' }).click();
  await page.getByLabel('Ab Sekunde').fill('60');
  await expect(record).toBeDisabled();
  await page.getByLabel('Ab Sekunde').fill('20');
  await page.getByLabel('Geschwindigkeit (km/h)').nth(1).fill('4');
  await page.getByLabel('Steigung (%), optional').nth(1).fill('2');
  await record.click();
  await page.getByRole('button', { name: 'Einheit abschließen' }).click();
  await expect.poll(() => document.history[0]?.logs[0]?.treadmillPhases).toEqual([
    { at: 0, speed: 3.5, incline: null }, { at: 20, speed: 4, incline: 2 }
  ]);
  await page.reload();
  await page.getByText('Trainingsprotokoll', { exact: true }).click();
  await expect(page.getByText('Ab 20 s bis 60 s · 4 km/h')).toContainText('2 % Steigung');
});

test('uncertainty opens the instructions and a compatible easier movement can replace an unstarted exercise', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const harder = { id: 'catalog-12', name: 'Liegestütz', requiredEquipment: [], easierVariant: 'Wandliegestütz', description: 'Stütze dich am Boden ab.' };
  const easier = { id: 'catalog-13', name: 'Wandliegestütz', requiredEquipment: [], description: 'Lege deine Hände an die Wand.' };
  const doc = { plan: { name: 'Mein Training', items: [] }, programs: [], activeProgramId: null, weeklyGoal: 0, history: [],
    session: { name: 'Einheit', guided: true, logs: [], skipped: [], startedAt: Date.now() - 15000, restUntil: null,
      items: [{ ...harder, reps: 5, sets: 1, rest: 0, weight: 0 }] } };
  await page.route('**/api/training-workspace', route => {
    if (route.request().method() === 'PUT') Object.assign(doc, route.request().postDataJSON().document);
    return route.fulfill({ json: { account: { admin: false }, document: doc, revision: 1 } });
  });
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [harder, easier] }));
  await page.goto('/training');
  await page.getByRole('button', { name: 'Hilfe bei der Übung' }).click();
  await page.getByRole('button', { name: 'Ich bin unsicher' }).click();
  await expect(page.getByRole('dialog', { name: 'Ausführung und Hinweise' })).toBeVisible();
  await page.getByRole('button', { name: 'Zurück zum Training' }).click();
  await page.getByRole('button', { name: 'Wandliegestütz als leichtere Variante wählen' }).click();
  await expect(page.getByRole('heading', { name: 'Wandliegestütz' })).toBeVisible();
  await expect.poll(() => doc.session.items[0].id).toBe('catalog-13');
});

test('resuming a guided treadmill workout keeps actions focused and preserves its chosen duration', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const item = { id: 'catalog-12', name: 'Gehen am Laufband', measurement: 'cardio', requiredEquipment: ['Laufband'],
    reps: null, sets: 1, duration: 30, weight: 0, rest: 0, description: 'Gehe mit gleichmäßigem Schritt.',
    prescriptions: { endurance: { label: 'Grundlagenausdauer', duration: 1800, minimumDuration: 900, sets: 1, rest: 0 } } };
  const document = { plan: { name: 'Mein Training', items: [] }, activeProgramId: null, history: [], programs: [], weeklyGoal: 0,
    session: { name: 'Begleitetes Training', guided: true, guidanceGoal: 'endurance', logs: [], skipped: [],
      startedAt: Date.now() - 15000, restUntil: null, items: [item] } };
  await page.route('**/api/training-workspace', route => {
    if (route.request().method() === 'PUT') Object.assign(document, route.request().postDataJSON().document);
    return route.fulfill({ json: { account: { admin: false }, document, revision: 1 } });
  });
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [item] }));
  await page.goto('/training');
  await expect(page.getByRole('button', { name: 'Zeit starten' })).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Einheit verwerfen' })).not.toBeVisible();
  await expect(page.getByLabel('Dein Eindruck')).not.toBeVisible();
  await expect.poll(() => document.session.items[0].duration).toBe(30);
  await expect(page.locator('.tm-set-target')).toContainText('30 Sekunden');
  await page.getByText('Tempo und Steigung vor dem Start', { exact: true }).click();
  await page.getByLabel('Steigung (%), optional').fill('4');
  await page.getByRole('button', { name: 'Zeit starten' }).click();
  await expect(page.getByRole('timer')).toContainText('30 Sekunden');
  await page.getByRole('button', { name: 'Gemessene Zeit übernehmen' }).click();
  await expect(page.getByLabel('Steigung (%), optional')).toHaveValue('4');
  await expect.poll(() => document.session.items[0].duration).toBe(30);
});
