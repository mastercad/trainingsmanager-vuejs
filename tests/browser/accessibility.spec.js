const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;

for (const width of [320, 820, 1440]) {
  test.describe('viewport ' + width, () => {
    test.use({ viewport: { width, height: 900 } });

    for (const path of ['/home', '/einstieg', '/login', '/register', '/passwort-vergessen', '/uebungen', '/training', '/trainingsplaene', '/verlauf']) {
      test('guest ' + path + ' fits and exposes accessible controls', async ({ page }) => {
        await page.goto(path);
        await expect(page.locator('main h1')).toBeVisible();
        if (path === '/login') {
          await expect(page.locator('.tm-google-sign-in')).toHaveAccessibleName('Mit Google anmelden');
          await expect(page.locator('.tm-kaderblick-sign-in')).toHaveAccessibleName('Mit Kaderblick anmelden');
        }
        const overflows = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
        expect(overflows).toBe(false);

        const audit = await new AxeBuilder({ page }).include('.tm-shell').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        expect(audit.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) }))).toEqual([]);
      });
    }
  });
}

test('keyboard users can skip navigation and leave the search dropdown with focus restored', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
  await page.route('**/api/training-workspace', route => route.fulfill({ json: {
    account: { admin: false }, revision: 1, document: {
      plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null,
      history: [], programs: [], weeklyGoal: 0
    }
  } }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [] }));
  await page.goto('/uebungen');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Zum Inhalt' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  const filter = page.getByRole('button', { name: 'Trainingsbereich: Alle Bereiche' });
  await filter.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('searchbox', { name: 'Trainingsbereich durchsuchen' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(filter).toBeFocused();
});

for (const width of [320, 820, 1440]) {
  test.describe('signed-in viewport ' + width, () => {
    test.use({ viewport: { width, height: 900 } });
    for (const path of ['/home', '/einstieg', '/uebungen', '/training', '/trainingsplaene', '/verlauf', '/muskeln/42']) {
      test('account ' + path + ' fits its viewport and exposes labelled controls', async ({ page }) => {
        await page.addInitScript(() => localStorage.setItem('isAuthenticated', 'true'));
        const exercise = { id: 'catalog-12', name: 'Beckenheben', area: 'Gesäß', equipment: 'Trainingsmatte',
          style: 'Eigengewicht', sets: 2, reps: 8, weight: 0, rest: 60 };
        await page.route('**/api/training-workspace', route => route.fulfill({ json: {
          account: { admin: false }, revision: 1, document: {
            plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null,
            history: [], programs: [], weeklyGoal: 2
          }
        } }));
        await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [exercise] }));
        await page.route('**/api/training-workspace/muscles/42', route => route.fulfill({ json: {
          id: 42, name: 'Oberer Brustmuskel', seoLink: 'oberer-brustmuskel'
        } }));

        await page.goto(path);
        await expect(page.locator('main h1')).toBeVisible();
        const overflows = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
        expect(overflows).toBe(false);
        const audit = await new AxeBuilder({ page }).include('.tm-shell').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        expect(audit.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) }))).toEqual([]);
      });
    }
  });
}

test('the starter remains usable with text and controls enlarged to 200 percent', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/einstieg');
  // CSS zoom exercises layout reflow and enlarged controls in Chromium headless.
  await page.addStyleTag({ content: 'body { zoom: 2; }' });
  const goal = page.getByLabel('Was möchtest du erreichen?');
  await goal.selectOption('strength');
  const submit = page.getByRole('button', { name: 'Meine Einheit ansehen' });
  await submit.focus();
  await expect(submit).toBeFocused();
  await page.keyboard.press('Enter');
  const preview = page.getByRole('region', { name: 'Dein Trainingsvorschlag' });
  await expect(preview).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
