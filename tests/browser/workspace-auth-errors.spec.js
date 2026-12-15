const { test, expect } = require('@playwright/test');

const workspace = {
  account: { admin: false }, revision: 1,
  document: {
    plan: { name: 'Mein Training', items: [] }, session: null, activeProgramId: null,
    history: [], programs: [], weeklyGoal: 0
  }
};

test('sends an expired session to login with a specific explanation and return path', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('isAuthenticated', 'true');
    localStorage.setItem('token', 'null');
    localStorage.setItem('refreshToken', 'null');
  });
  await page.route('**/api/training-workspace', route => {
    expect(route.request().headers().authorization).toBeUndefined();
    return route.fulfill({ status: 401, json: { code: 401, message: 'JWT Token not found' } });
  });
  await page.route('**/api/training-workspace/starters', route => route.fulfill({ json: [] }));
  await page.goto('/verlauf?ansicht=alle');
  await expect(page.getByRole('status')).toContainText('Deine Anmeldung ist abgelaufen');
  expect(new URL(page.url()).searchParams.get('redirect')).toBe('/verlauf?ansicht=alle');
  expect(await page.evaluate(() => localStorage.getItem('isAuthenticated'))).toBeNull();
});

test('refreshes an expired token and retries loading the workspace', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('isAuthenticated', 'true');
    localStorage.setItem('token', 'old');
    localStorage.setItem('refreshToken', 'refresh-old');
  });
  const requests = [];
  let refreshes = 0;
  await page.route('**/api/token/refresh', route => {
    refreshes++;
    expect(route.request().postDataJSON()).toEqual({ refresh_token: 'refresh-old' });
    return route.fulfill({ json: { token: 'new', refresh_token: 'refresh-new', user: 'tester' } });
  });
  await page.route('**/api/training-workspace', route => {
    const token = route.request().headers().authorization;
    requests.push(token);
    return token === 'Bearer new' ? route.fulfill({ json: workspace })
      : route.fulfill({ status: 401, json: { code: 401, message: 'Expired JWT Token' } });
  });
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [] }));
  await page.goto('/verlauf');
  await expect(page.getByRole('heading', { name: 'Trainingsziele und Leistung' })).toBeVisible();
  expect(requests).toEqual(['Bearer old', 'Bearer new']);
  expect(refreshes).toBe(1);
});

test('shows a server failure with its HTTP status and permits retry', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('isAuthenticated', 'true');
    localStorage.setItem('token', 'valid');
  });
  let attempts = 0;
  await page.route('**/api/training-workspace', route => ++attempts === 1
    ? route.fulfill({ status: 500, json: { message: 'Interne Fehlermeldung mit technischen Details' } })
    : route.fulfill({ json: workspace }));
  await page.route('**/api/training-workspace/catalog', route => route.fulfill({ json: [] }));
  await page.goto('/verlauf');
  await expect(page.getByRole('alert')).toContainText('HTTP 500');
  await expect(page.getByRole('alert')).not.toContainText('technischen Details');
  await page.getByRole('button', { name: 'Trainingsdaten erneut laden' }).click();
  await expect(page.getByRole('heading', { name: 'Trainingsziele und Leistung' })).toBeVisible();
});

test('keeps the session when the token service has a temporary server failure', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('isAuthenticated', 'true');
    localStorage.setItem('token', 'old');
    localStorage.setItem('refreshToken', 'refresh-old');
  });
  await page.route('**/api/training-workspace', route => route.fulfill({ status: 401, json: { code: 401 } }));
  await page.route('**/api/token/refresh', route => route.fulfill({ status: 503, json: { message: 'Unavailable' } }));
  await page.goto('/verlauf');
  await expect(page.getByRole('alert')).toContainText('HTTP 503');
  expect(new URL(page.url()).pathname).toBe('/verlauf');
  expect(await page.evaluate(() => localStorage.getItem('isAuthenticated'))).toBe('true');
});
