const { readFileSync } = require('node:fs');
const { test, expect } = require('@playwright/test');
const routes = require('./route-matrix.cjs');

const emptyWorkspace = {
  plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null,
  history: [], programs: [], weeklyGoal: 0
};

async function account(page, role) {
  const claims = Buffer.from(JSON.stringify({ roles: [role] })).toString('base64url');
  await page.addInitScript(token => {
    if (sessionStorage.getItem('route-matrix-account')) return;
    sessionStorage.setItem('route-matrix-account', '1');
    localStorage.setItem('isAuthenticated', 'true');
    localStorage.setItem('token', token);
  }, 'eyJhbGciOiJ0ZXN0In0.' + claims + '.fixture');
}

async function stubTrainingApi(page, failedResource) {
  const attempts = [];
  await page.route('**/api/**', route => {
    const { pathname } = new URL(route.request().url());
    const method = route.request().method();
    if (method !== 'GET') return route.abort();
    if (pathname === '/api/training-workspace') {
      return route.fulfill({ json: { account: { admin: true }, revision: 1, document: emptyWorkspace } });
    }
    if (pathname === '/api/training-workspace/demo/aktiv' || pathname === '/api/training-workspace/demo') {
      return route.fulfill({ json: { result: null, completed: null } });
    }
    if (/^\/api\/training-workspace\/muscles\//.test(pathname)) {
      return route.fulfill({ status: 404, json: {} });
    }
    if (pathname === '/api/' + failedResource) {
      attempts.push(pathname);
      if (attempts.length === 1) return route.fulfill({ status: 503, json: {} });
    }
    return route.fulfill({ json: [] });
  });
  return attempts;
}

test('every configured frontend path has a matrix entry', () => {
  const source = readFileSync('assets/js/router/index.js', 'utf8');
  const records = [...source.matchAll(/\bpath:\s*'([^']+)'|\[\s*'(\/[^']+)'\s*,\s*'[^']+'\s*,\s*'(?:overview|library|workout|guide|plans|history)'\s*\]/g)];
  const registered = records.map(match => (match[1] ?? match[2]).replace(/\\\\/g, '\\')).sort();
  expect(routes.map(route => route.path).sort()).toEqual(registered);
});

for (const route of routes) {
  const url = route.url ?? route.path;
  test(`route matrix: ${url} loads for its permitted role`, async ({ page }) => {
    if (route.access) await account(page, route.access === 'admin' ? 'ROLE_ADMIN' : 'ROLE_USER');
    if (url !== '/api') await stubTrainingApi(page);
    await page.goto(url);

    if (route.redirect) await expect(page).toHaveURL(new RegExp(route.redirect + '$'));
    if (route.heading) await expect(page.getByRole('heading', { name: route.heading, exact: true })).toBeVisible();
    if (route.selector) await expect(page.locator(route.selector).first()).toBeVisible();
    if (route.fallback) await expect(page.locator(route.fallback).first()).toBeVisible();

    if (route.action) await expect(page.getByRole('button', { name: route.action, exact: true })).toBeVisible();
  });

  if (route.access) {
    test(`route matrix: ${url} redirects a guest with the original destination`, async ({ page }) => {
      await page.goto(url);
      await expect(page.getByRole('heading', { name: 'Anmelden', exact: true })).toBeVisible();
      expect(new URL(page.url()).searchParams.get('redirect')).toBe(route.redirect ?? url);
    });
  }

  if (route.access === 'admin') {
    test(`route matrix: ${url} rejects an ordinary account`, async ({ page }) => {
      await account(page, 'ROLE_USER');
      await page.goto(url);
      await expect(page.getByRole('heading', { name: 'Kein Zugriff' })).toBeVisible();
    });
  }

  if (route.resource) {
    test(`route matrix: ${url} recovers from a failed list request`, async ({ page }) => {
      await account(page, 'ROLE_ADMIN');
      const attempts = await stubTrainingApi(page, route.resource);
      await page.goto(url);
      await expect(page.getByRole('alert')).toContainText('nicht geladen werden');
      await page.getByRole('button', { name: route.resource === 'exercises' ? 'Erneut laden' : 'Erneut versuchen' }).click();
      if (route.resource === 'exercises') {
        await expect(page.getByRole('heading', { name: 'Noch keine Übungen vorhanden' })).toBeVisible();
      } else {
        await expect(page.getByRole('status')).toContainText('Noch keine');
      }
      expect(attempts).toHaveLength(2);
    });
  }
}

test('route matrix: logout clears the authenticated menu and a protected link requests login again', async ({ page }) => {
  await account(page, 'ROLE_ADMIN');
  await stubTrainingApi(page);
  await page.route('**/logout', route => route.fulfill({ json: {} }));
  await page.goto('/admin/devices');
  await page.getByText('Konto', { exact: true }).click();
  await page.getByRole('button', { name: 'Abmelden', exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole('link', { name: 'Anmelden', exact: true })).toBeVisible();
  await page.goto('/admin/devices');
  await expect(page.getByRole('heading', { name: 'Anmelden', exact: true })).toBeVisible();
  expect(new URL(page.url()).searchParams.get('redirect')).toBe('/admin/devices');
});
