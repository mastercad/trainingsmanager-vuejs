const { test, expect } = require('@playwright/test');

async function openTrainingConditions(page) {
  const summary = page.getByText('Ort, Zeit und Ausrüstung anpassen', { exact: true });
  if (!await summary.evaluate(element => element.parentElement.open)) await summary.click();
}


const movement = {
  id: 'catalog-12', name: 'Kniebeuge ohne Gewicht', area: 'Beine', equipment: 'Ohne Geräte',
  requiredEquipment: [], style: 'Eigengewicht', beginnerGoal: 'strength', description: 'Beuge die Knie kontrolliert.'
};

test('a guest keeps the selected goal and time when opening the login step', async ({ page }) => {
  await page.route('**/api/training-workspace/guidance', route => route.fulfill({ json: [movement] }));
  await page.goto('/einstieg');
  await page.getByLabel('Was möchtest du erreichen?').selectOption('strength');
  await openTrainingConditions(page);
  await page.getByLabel('Wie viel Zeit hast du heute?').selectOption('5');
  await page.getByRole('button', { name: 'Meine Einheit ansehen' }).click();
  await expect(page.getByRole('region', { name: 'Dein Trainingsvorschlag' })).toContainText('Kniebeuge ohne Gewicht');
  await page.getByRole('link', { name: 'Anmelden und weitermachen' }).click();
  const destination = new URL(page.url()).searchParams.get('redirect');
  expect(destination).toContain('ziel=strength');
  expect(destination).toContain('minuten=5');
});

test('beginners can start, give feedback and return to a shorter suggested practice', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const document = { plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null, history: [], programs: [], weeklyGoal: 0 };
  await page.route('**/api/training-workspace', route => {
    if (route.request().method() === 'PUT') Object.assign(document, route.request().postDataJSON().document);
    return route.fulfill({ json: { account: { admin: false }, revision: 1, document } });
  });
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [movement] }));
  await page.goto('/einstieg?ziel=strength&minuten=5&erfahrung=first');
  await expect(page.getByRole('region', { name: 'Dein Trainingsvorschlag' })).toContainText('5 Wiederholungen');
  await page.getByRole('button', { name: 'Begleitetes Training starten' }).click();
  await expect(page.getByRole('button', { name: 'Satz erfassen' })).toBeVisible();
  await page.getByRole('button', { name: 'Satz erfassen' }).click();
  await page.getByRole('button', { name: 'Rückmeldung zur Einheit' }).click();
  await page.getByLabel('Dein Eindruck').selectOption('hard');
  await page.getByRole('dialog', { name: 'Rückmeldung zur Einheit' }).getByRole('button', { name: 'Einheit abschließen', exact: true }).click();
  await page.getByRole('link', { name: 'Trainingsvorschlag und Anleitung öffnen' }).click();
  await expect(page.getByRole('region', { name: 'Dein Trainingsvorschlag' })).toContainText('3 Wiederholungen');
  await expect.poll(() => document.history[0]?.feedback).toBe('hard');
});

test('uncertainty can be saved even if the beginner did not complete a set', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const document = {
    plan: { name: 'Mein Training', items: [] }, activeProgramId: null, history: [], programs: [], weeklyGoal: 0,
    session: { name: 'Begleitetes Training', guided: true, feedback: null, startedAt: Date.now() - 15000,
      skipped: [], logs: [], restUntil: null, items: [{ ...movement, reps: 5, sets: 1, rest: 60, weight: 0 }] }
  };
  await page.route('**/api/training-workspace', route => {
    if (route.request().method() === 'PUT') Object.assign(document, route.request().postDataJSON().document);
    return route.fulfill({ json: { account: { admin: false }, revision: 1, document } });
  });
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [movement] }));
  await page.goto('/training');
  await page.getByRole('button', { name: 'Training verwalten' }).click();
  await page.getByRole('button', { name: 'Rückmeldung zur Einheit' }).click();
  await page.getByLabel('Dein Eindruck').selectOption('unsure');
  await page.getByLabel('Bei welcher Übung?').selectOption('catalog-12');
  await page.getByRole('button', { name: 'Beenden und Rückmeldung speichern' }).click();
  await expect(page).toHaveURL(/\/verlauf$/);
  await expect(page.getByRole('region', { name: 'Übung zuerst in Ruhe ansehen' })).toContainText('bei der Ausführung unsicher');
  await expect.poll(() => document.history[0]).toMatchObject({ incomplete: true, logs: [], feedbackExercise: 'catalog-12' });
});

test('a beginner can choose a weekly day and open the saved plan', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const document = { plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null, history: [], programs: [], weeklyGoal: 0 };
  await page.route('**/api/training-workspace', route => {
    if (route.request().method() === 'PUT') Object.assign(document, route.request().postDataJSON().document);
    return route.fulfill({ json: { account: { admin: false }, revision: 1, document } });
  });
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [movement] }));
  await page.goto('/einstieg?ziel=strength&minuten=5&erfahrung=first');
  await page.getByText('Diese Einheit für meine Woche einplanen', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Als Wochenplan speichern' })).toBeDisabled();
  await page.getByRole('checkbox', { name: 'Montag' }).check();
  await page.getByRole('button', { name: 'Als Wochenplan speichern' }).click();
  await expect(page).toHaveURL(/\/trainingsplaene\?plan=/);
  await expect(page.locator('.tm-prescription h3')).toHaveText('Kniebeuge ohne Gewicht');
  await expect.poll(() => document.programs[0]?.units[0]?.days).toEqual([1]);
  expect(document.guidance.programId).toBe(document.programs[0].id);
  const confirmation = page.getByRole('region', { name: 'Deine Planung im Überblick' });
  await expect(confirmation).toContainText('Aktiver Plan');
  await expect(confirmation).toContainText('Nächster Termin');
  await expect(confirmation).toContainText('Montag');
});

test('the published endurance guide includes illustrated walking without equipment', async ({ page }) => {
  await page.goto('/einstieg');
  await page.getByLabel('Was möchtest du erreichen?').selectOption('endurance');
  await openTrainingConditions(page);
  await page.getByLabel('Wie viel Zeit hast du heute?').selectOption('15');
  await page.getByRole('button', { name: 'Meine Einheit ansehen' }).click();
  const walking = page.getByRole('listitem').filter({ hasText: 'Gehen auf ebener Strecke' });
  await expect(walking).toBeVisible();
  await walking.getByText('So geht die Übung', { exact: true }).click();
  await expect(walking.locator('.exercise-instructions-gallery img')).toHaveCount(3);
  const image = walking.locator('.tm-guide-exercise img');
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate(node => node.naturalWidth)).toBeGreaterThan(0);
});

test('signing in applies the proposal the guest chose even if the account has an earlier goal', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const document = { plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null, history: [], programs: [], weeklyGoal: 0,
    guidance: { goal: 'mobility', equipment: [], experience: 'returning', minutes: 15 } };
  await page.route('**/api/training-workspace', route => {
    if (route.request().method() === 'PUT') Object.assign(document, route.request().postDataJSON().document);
    return route.fulfill({ json: { account: { admin: false }, revision: 1, document } });
  });
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [movement] }));
  await page.goto('/einstieg?ziel=strength&minuten=5&erfahrung=first');
  await expect(page.getByRole('region', { name: 'Dein Trainingsvorschlag' })).toContainText('Kniebeuge ohne Gewicht');
  await openTrainingConditions(page);
  await expect(page.getByLabel('Wie viel Zeit hast du heute?')).toHaveValue('5');
  await expect.poll(() => document.guidance.goal).toBe('strength');
  await expect(page).toHaveURL(/\/einstieg$/);
});

test('changing a guided weekday keeps one active plan and an open workout has a direct return action', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const item = { ...movement, sets: 1, reps: 5, weight: 0, rest: 60 };
  const document = {
    plan: { name: 'Mein Training', items: [] }, activeProgramId: 'original', history: [], weeklyGoal: 0,
    guidance: { goal: 'strength', minutes: 5, experience: 'first', equipment: [], programId: 'original' },
    programs: [{ id: 'original', name: 'Mein Wochenplan', type: 'standard', units: [{ id: 'monday', name: 'Meine Einheit', days: [1], items: [item] }] }],
    session: { name: 'Laufendes Training', startedAt: Date.now() - 15000, restUntil: null, logs: [], skipped: [], items: [item] }
  };
  await page.route('**/api/training-workspace', route => {
    if (route.request().method() === 'PUT') Object.assign(document, route.request().postDataJSON().document);
    return route.fulfill({ json: { account: { admin: false }, revision: 1, document } });
  });
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [movement] }));
  await page.goto('/einstieg');
  const proposal = page.getByRole('region', { name: 'Dein Trainingsvorschlag' });
  await proposal.getByRole('link', { name: 'Laufendes Training fortsetzen' }).click();
  await expect(page).toHaveURL(/\/training$/);
  await page.goto('/einstieg');
  await proposal.getByText('Trainingstage im Wochenplan ändern', { exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Montag' })).toBeChecked();
  await page.getByRole('checkbox', { name: 'Montag' }).uncheck();
  await page.getByRole('checkbox', { name: 'Dienstag' }).check();
  await proposal.getByRole('button', { name: 'Trainingstage speichern' }).click();
  await expect(page).toHaveURL(/\/trainingsplaene\?plan=original$/);
  await expect.poll(() => document.programs[0].units[0].days).toEqual([2]);
  expect(document.programs).toHaveLength(1);
  expect(document.activeProgramId).toBe('original');
});

test('accepting a shorter proposal updates the scheduled workout without moving the date', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const item = { ...movement, sets: 1, reps: 5, weight: 0, rest: 60 };
  const entry = { name: 'Begleitetes Training', guided: true, guidanceGoal: 'strength', feedback: 'hard',
    items: [item], logs: [], skipped: [], incomplete: true, startedAt: Date.now() - 15000, finishedAt: Date.now() - 5000 };
  const document = { plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: 'original', weeklyGoal: 0,
    guidance: { goal: 'strength', minutes: 5, experience: 'first', equipment: [], programId: 'original' },
    history: [entry],
    programs: [{ id: 'original', name: 'Mein Wochenplan', type: 'standard', units: [{ id: 'today', name: 'Meine Einheit', days: [new Date().getDay()], items: [item] }] }] };
  await page.route('**/api/training-workspace', route => {
    if (route.request().method() === 'PUT') Object.assign(document, route.request().postDataJSON().document);
    return route.fulfill({ json: { account: { admin: false }, revision: 1, document } });
  });
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [movement] }));
  await page.goto('/verlauf');
  await page.getByRole('link', { name: 'Trainingsvorschlag und Anleitung öffnen' }).click();
  const proposal = page.getByRole('region', { name: 'Dein Trainingsvorschlag' });
  await expect(proposal).toContainText('3 Wiederholungen');
  await proposal.getByText('Vorschlag in meinem Wochenplan übernehmen', { exact: true }).click();
  await proposal.getByRole('button', { name: 'Übungen und Vorgaben übernehmen' }).click();
  await expect(page).toHaveURL(/\/trainingsplaene\?plan=original$/);
  await expect.poll(() => document.programs[0]?.units[0]?.items[0]?.reps).toBe(3);
  expect(document.programs[0].units[0].days).toEqual([new Date().getDay()]);
  await page.goto('/training');
  await page.locator('.tm-today').getByRole('button', { name: 'Training starten' }).click();
  await expect(page.locator('.tm-set-target')).toContainText('3 Wiederholungen');
});

test('a guest can recover from a missing goal and explicitly change a short time budget', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 720 });
  await page.goto('/einstieg');
  await page.getByRole('button', { name: 'Meine Einheit ansehen' }).click();
  const issue = page.getByRole('dialog');
  await expect(issue).toBeVisible();
  await issue.getByRole('button').first().click();
  const goal = page.getByLabel('Was möchtest du erreichen?');
  await expect(goal).toBeFocused();
  await goal.selectOption('endurance');
  await openTrainingConditions(page);
  const time = page.getByLabel('Wie viel Zeit hast du heute?');
  await expect(time).toHaveValue('15');
  await time.selectOption('5');
  await page.getByRole('button', { name: 'Meine Einheit ansehen' }).click();
  const proposal = page.getByRole('region', { name: 'Dein Trainingsvorschlag' });
  await expect(time).toHaveValue('5');
  await expect(proposal).toContainText('keinen passenden Vorschlag');
  await proposal.getByRole('button', { name: 'Vorschlag für 15 Minuten anzeigen' }).click();
  await expect(proposal).not.toContainText('keinen passenden Vorschlag');
});

test('a weight direction chosen during onboarding stays selected in the optional measurement', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const entry = { name: 'Begleitetes Training', guided: true, guidanceGoal: 'weight-gain',
    feedback: 'good', items: [{ ...movement, reps: 5, sets: 1, rest: 0, weight: 0 }],
    logs: [{ slot: '0:1', name: movement.name, reps: 5, weight: 0 }], skipped: [],
    startedAt: Date.now() - 15000, finishedAt: Date.now() - 5000 };
  const document = { plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null,
    history: [entry], programs: [], weeklyGoal: 0, guidance: { goal: 'weight-gain', minutes: 5, experience: 'first', equipment: [] } };
  await page.route('**/api/training-workspace', route => {
    if (route.request().method() === 'PUT') Object.assign(document, route.request().postDataJSON().document);
    return route.fulfill({ json: { account: { admin: false }, revision: 1, document } });
  });
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [movement] }));
  await page.goto('/verlauf');
  await page.getByRole('button', { name: 'Optional: Gewichtszunahme beobachten' }).click();
  await expect(page.getByLabel('Was möchtest du beim Gewicht erreichen?')).toHaveValue('1');
  await page.getByLabel('Was möchtest du beim Gewicht erreichen?').selectOption('0');
  await page.getByRole('button', { name: 'Referenzziel speichern' }).click();
  await expect.poll(() => document.performanceGoals?.[0]).toMatchObject({ weightDirection: 0, name: 'Körpergewicht beobachten' });
});

test('outdoor equipment is hidden and removing the last exercise gives a recovery action', async ({ page }) => {
  await page.goto('/einstieg');
  await page.getByLabel('Was möchtest du erreichen?').selectOption('endurance');
  await openTrainingConditions(page);
  await page.getByLabel('Wie viel Zeit hast du heute?').selectOption('15');
  await page.getByLabel('Wo möchtest du trainieren?').selectOption('gym');
  await page.getByRole('checkbox', { name: 'Laufband' }).check();
  await openTrainingConditions(page);
  await page.getByLabel('Wo möchtest du trainieren?').selectOption('outdoors');
  await expect(page.getByRole('checkbox', { name: 'Laufband' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Meine Einheit ansehen' }).click();
  const proposal = page.getByRole('region', { name: 'Dein Trainingsvorschlag' });
  await expect(proposal).toContainText('Gehen auf ebener Strecke');
  await expect(proposal).not.toContainText('Gehen am Laufband');
  await proposal.getByText('Andere Übung oder heute auslassen', { exact: true }).click();
  await proposal.getByRole('button', { name: 'Heute auslassen' }).click();
  await expect(proposal).toContainText('keinen passenden Vorschlag');
  await proposal.getByRole('button', { name: 'Ausgelassene und geänderte Übungen zurückholen' }).click();
  await expect(proposal).toContainText('Gehen auf ebener Strecke');
});

test('a completed guided workout links directly to the compatible easier variant', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const easier = { ...movement, id: 'catalog-19', name: 'Wandliegestütz', description: 'Vor einer freien Wand aufstellen.' };
  const hard = { ...movement, id: 'catalog-18', name: 'Liegestütz', easierVariant: easier.name };
  const item = { ...hard, sets: 1, reps: 5, rest: 0, weight: 0 };
  const now = Date.now();
  const document = { plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null, weeklyGoal: 0, programs: [],
    guidance: { goal: 'strength', minutes: 5, experience: 'first', equipment: [] },
    history: [{ name: 'Begleitetes Training', guided: true, guidanceGoal: 'strength', feedback: 'unsure',
      feedbackExercise: item.id, items: [item], logs: [{ name: item.name, slot: '0:1', reps: 5, weight: 0 }],
      skipped: [], incomplete: false, startedAt: now - 60_000, finishedAt: now - 500 }] };
  await page.route('**/api/training-workspace', route => route.fulfill({ json: { account: { admin: false }, revision: 1, document } }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [hard, easier] }));
  await page.goto('/verlauf');
  await page.getByRole('link', { name: 'Leichtere Variante ansehen · Wandliegestütz' }).click();
  await expect(page.locator('.tm-exercise h3')).toHaveText('Wandliegestütz');
  await expect(page.locator('.tm-exercise-instructions')).toHaveAttribute('open', '');
});

test('offers movement, weight, mobility, stretching and a named goal without requiring extra setup', async ({ page }) => {
  await page.route('**/api/training-workspace/guidance', route => route.fulfill({ json: [
    { id: 'catalog-1', name: 'Kurze Bewegungseinheit', beginnerGoal: 'endurance', description: 'In ruhigem Tempo bewegen.', equipment: 'Ohne Geräte', requiredEquipment: [], measurement: 'cardio' },
    { id: 'catalog-2', name: 'Beweglichkeit üben', beginnerGoal: 'mobility', description: 'Die Bewegung in Ruhe ausführen.', equipment: 'Ohne Geräte', requiredEquipment: [], measurement: 'time' },
    { id: 'catalog-3', name: 'Dehnen an der Wand', style: 'Dehnung', description: 'Tritt vor eine Wand und nimm die beschriebene Position ein.', equipment: 'Ohne Geräte', requiredEquipment: [], measurement: 'time' }
  ] }));
  await page.goto('/einstieg');
  const goal = page.getByLabel('Was möchtest du erreichen?');
  const proposal = page.getByRole('region', { name: 'Dein Trainingsvorschlag' });
  await expect(page.getByLabel('Wie viel Zeit hast du heute?')).not.toBeVisible();
  for (const [value, expectedExercise] of [
    ['activity', 'Kurze Bewegungseinheit'], ['weight', 'Kurze Bewegungseinheit'],
    ['mobility', 'Beweglichkeit üben'], ['stretch', 'Dehnen an der Wand']
  ]) {
    await goal.selectOption(value);
    await page.getByRole('button', { name: /Meine Einheit ansehen|Vorschlag aktualisieren/ }).click();
    await expect(proposal.getByText(expectedExercise, { exact: true })).toBeVisible();
  }
  await goal.selectOption('custom');
  await page.getByLabel('Was soll sich für dich ändern?').fill('Mich fürs Tanzen wieder wohler bewegen');
  await page.getByLabel('Womit möchtest du anfangen?').selectOption('stretch');
  await page.getByRole('button', { name: 'Vorschlag aktualisieren' }).click();
  await expect(proposal.getByRole('heading', { name: 'Mich fürs Tanzen wieder wohler bewegen' })).toBeVisible();
  await expect(proposal.getByText('Dehnen an der Wand', { exact: true })).toBeVisible();
  await page.getByLabel('Womit möchtest du anfangen?').selectOption('self');
  await page.getByRole('button', { name: 'Ziel übernehmen und Übungen auswählen' }).click();
  await expect(page).toHaveURL(/\/uebungen$/);
});

test('the first endurance proposal leads from a catalogued fifteen-minute proposal to a saved timed effort', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  await page.clock.install();
  const walk = {
    ...movement, name: 'Gehen auf ebener Strecke', measurement: 'cardio',
    requiredEquipment: [], equipment: 'Ohne Geräte', beginnerGoal: 'endurance',
    prescriptions: { endurance: { duration: 1800, minimumDuration: 900, sets: 1, rest: 0 } }
  };
  const document = { plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null, history: [], programs: [], weeklyGoal: 0 };
  await page.route('**/api/training-workspace', route => {
    if (route.request().method() === 'PUT') Object.assign(document, route.request().postDataJSON().document);
    return route.fulfill({ json: { account: { admin: false }, revision: 1, document } });
  });
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [walk] }));
  await page.goto('/einstieg?ziel=endurance&minuten=15&erfahrung=first');
  await expect(page.getByRole('region', { name: 'Dein Trainingsvorschlag' })).toContainText('15 Minuten');
  await page.getByRole('button', { name: 'Begleitetes Training starten' }).click();
  const form = page.getByRole('form', { name: 'Durchgang erfassen' });
  await expect(form.getByRole('heading', { name: 'Durchgang starten' })).toBeVisible();
  await expect(form.getByText('Wie war die Belastung bei diesem Durchgang?')).toHaveCount(0);
  await form.getByRole('button', { name: 'Zeit starten' }).click();
  await expect(form.getByRole('timer')).toBeVisible();
  await page.clock.fastForward(125000);
  await form.getByRole('button', { name: 'Gemessene Zeit übernehmen' }).click();
  await expect(form.getByRole('heading', { name: 'Durchgang auswerten' })).toBeVisible();
  await form.getByRole('button', { name: 'Durchgang erfassen' }).click();
  await page.getByRole('button', { name: 'Einheit abschließen' }).click();
  await expect.poll(() => document.history[0]?.logs[0]?.duration).toBeGreaterThanOrEqual(125);
});

test('a short time budget does not silently shorten the treadmill prescription from the database', async ({ page }) => {
  await page.goto('/einstieg');
  await page.getByLabel('Was möchtest du erreichen?').selectOption('endurance');
  await openTrainingConditions(page);
  await page.getByLabel('Wie viel Zeit hast du heute?').selectOption('5');
  await page.getByLabel('Wo möchtest du trainieren?').selectOption('gym');
  await page.getByRole('checkbox', { name: 'Laufband' }).check();
  await page.getByRole('button', { name: 'Meine Einheit ansehen' }).click();
  const proposal = page.getByRole('region', { name: 'Dein Trainingsvorschlag' });
  await expect(proposal.getByRole('button', { name: 'Vorschlag ohne Konto starten' })).toHaveCount(0);
  await proposal.getByRole('button', { name: 'Vorschlag für 15 Minuten anzeigen' }).click();
  const walking = proposal.getByRole('listitem').filter({ hasText: 'Gehen am Laufband' });
  await expect(walking).toContainText('15 Minuten');
});
