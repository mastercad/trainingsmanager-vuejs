const { test, expect } = require('@playwright/test');

test.use({ viewport: { width: 390, height: 844 } });

const exercise = {
  id: 'catalog-12', name: 'Beckenheben', equipment: 'Trainingsmatte',
  area: 'Gesäß', style: 'Eigengewicht', sets: 2, reps: 8, weight: 0, rest: 60
};

async function account(page, days, incomplete = false) {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  const unit = { id: 'unit', name: 'Unterkörper', days, items: [exercise] };
  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: false }, revision: 1, document: {
      plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: 'plan',
      programs: [{ id: 'plan', name: 'Mein Wochenplan', type: 'standard', units: [unit] }],
      history: incomplete ? [{
        unitId: 'unit', name: unit.name, finishedAt: Date.now(), startedAt: Date.now() - 60000,
        incomplete: true, logs: []
      }] : [],
      weeklyGoal: 2
    }
  } }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [exercise] }));
}

test('the mobile dashboard puts today’s workout and start action before the introductory image', async ({ page }) => {
  await account(page, [new Date().getDay()]);
  await page.goto('/home');
  const today = page.getByRole('region', { name: 'Nächster Schritt' });
  await expect(today.getByRole('heading', { name: 'Unterkörper' })).toBeVisible();
  await expect(today).toContainText('1 Übung');
  await expect(today).toContainText('Beckenheben');
  const start = today.getByRole('button', { name: 'Heutige Einheit starten' });
  await expect(start).toBeInViewport();
  await start.click();
  await expect(page.getByRole('button', { name: 'Satz erfassen' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Beckenheben', exact: true })).toBeVisible();
});

test('a rest day points to the next scheduled unit without offering to start it as today’s session', async ({ page }) => {
  const next = new Date();
  next.setDate(next.getDate() + 2);
  await account(page, [next.getDay()]);
  await page.goto('/home');

  const today = page.getByRole('region', { name: 'Nächster Schritt' });
  await expect(today).toContainText('Heute steht keine Einheit im Plan.');
  await expect(today).toContainText('Nächster Termin:');
  await expect(today).toContainText(next.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
  await expect(today.getByRole('button', { name: 'Heutige Einheit starten' })).toHaveCount(0);
});

test('a partial workout appears as partial on both the dashboard and the training page', async ({ page }) => {
  await account(page, [new Date().getDay()], true);
  await page.goto('/home');
  const today = page.getByRole('region', { name: 'Nächster Schritt' });
  await expect(today).toContainText('Teilweise absolviert');
  await today.getByRole('link', { name: 'Heutiges Training öffnen' }).click();
  await expect(page.locator('.tm-today')).toContainText('Teilweise absolviert');
  await expect(page.locator('.tm-today')).not.toContainText('Abgeschlossen');
});

test('guests can find a guided workout or open the example directly from the introductory image', async ({ page }) => {
  await page.goto('/home');
  const introduction = page.getByRole('region', { name: 'Mach dein Training zu deinem.' });
  await expect(introduction.getByRole('img')).toBeVisible();
  await expect(introduction.getByRole('link', { name: 'Erste Einheit finden' })).toHaveAttribute('href', '/einstieg');
  await introduction.getByRole('link', { name: 'Erste Einheit ausprobieren' }).click();
  await expect(page).toHaveURL(/\/training\?start=beispiel$/);
  await expect(page.getByRole('heading', { name: 'Beispiel-Einheit ohne Geräte' })).toBeVisible();
});

async function dashboardAccount(page, programs, history) {
  await page.clock.setFixedTime(new Date('2026-12-16T12:00:00'));
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: false }, revision: 1, document: {
      plan: { name: 'Mein Training', items: [] }, session: null,
      activeProgramId: programs[0]?.id ?? null, programs, history, weeklyGoal: 2
    }
  } }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [exercise] }));
}

test('the weekly overview counts scheduled completions once and shows the next date', async ({ page }) => {
  const unit = { id: 'unit', name: 'Unterkörper', days: [1, 2, 4], items: [exercise] };
  const entry = (date, overrides) => {
    const finishedAt = new Date(date + 'T12:00:00').getTime();
    return { programId: 'plan', unitId: 'unit', name: unit.name, finishedAt, startedAt: finishedAt - 60000,
      incomplete: false, items: unit.items, logs: [], ...overrides };
  };
  await dashboardAccount(page, [{ id: 'plan', name: 'Mein Wochenplan', type: 'standard', units: [unit] }], [
    entry('2026-12-14'), entry('2026-12-14'),
    entry('2026-12-15', { incomplete: true }),
    entry('2026-12-15', { programId: 'other-plan' }),
    entry('2026-12-13'),
    entry('2026-12-16', { programId: undefined, unitId: undefined })
  ]);
  await page.goto('/home');
  const week = page.getByRole('region', { name: 'Deine Trainingswoche' });
  await expect(week).toContainText('1 von 3 geplanten Einheiten abgeschlossen');
  await expect(week.getByRole('progressbar')).toHaveAttribute('value', '1');
  await expect(week).toContainText('Donnerstag, 17. Dezember 2026 · Unterkörper');
  await expect(week.getByRole('link', { name: 'Trainingsplan ansehen' })).toHaveAttribute('href', '/trainingsplaene?plan=plan');
});

test('with no scheduled plan, the last workout is named and can be repeated', async ({ page }) => {
  const finishedAt = new Date('2026-12-15T12:00:00').getTime();
  await dashboardAccount(page, [], [{
    name: 'Freier Unterkörper', finishedAt, startedAt: finishedAt - 60000,
    incomplete: true, items: [exercise], logs: []
  }]);
  await page.goto('/home');
  const week = page.getByRole('region', { name: 'Deine Trainingswoche' });
  await expect(week).toContainText('Freier Unterkörper · Dienstag, 15. Dezember 2026 · Teilweise absolviert');
  await expect(week.getByRole('progressbar')).toHaveCount(0);
  await week.getByRole('button', { name: 'Letzte Einheit wiederholen' }).click();
  await expect(page).toHaveURL(/\/training$/);
  await expect(page.getByRole('heading', { name: 'Beckenheben', exact: true })).toBeVisible();
});

test('the weekly overview credits a block workout to its planned date when made up later', async ({ page }) => {
  const priorWeek = { id: 'unit', name: 'Einstieg', days: [0], items: [exercise] };
  const currentWeek = { ...priorWeek, name: 'Unterkörper', days: [1, 4] };
  const finishedAt = new Date('2026-12-16T09:00:00').getTime();
  const result = scheduledFor => ({
    programId: 'block', unitId: 'unit', blockStart: '2026-12-07', scheduledFor,
    name: 'Unterkörper', finishedAt, startedAt: finishedAt - 60000,
    items: [exercise], incomplete: false, logs: []
  });
  await dashboardAccount(page, [{
    id: 'block', name: 'Trainingsblock', type: 'standard', units: [priorWeek],
    block: { start: '2026-12-07', weeks: [{ units: [priorWeek] }, { units: [currentWeek] }] }
  }], [result('2026-12-13'), result('2026-12-14')]);
  await page.goto('/home');
  const week = page.getByRole('region', { name: 'Deine Trainingswoche' });
  await expect(week).toContainText('1 von 2 geplanten Einheiten abgeschlossen');
  await expect(week).toContainText('Donnerstag, 17. Dezember 2026 · Unterkörper');
});
