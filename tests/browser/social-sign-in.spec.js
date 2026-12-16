const { randomUUID } = require('node:crypto');
const { test, expect } = require('@playwright/test');

test.skip(process.env.TRAINING_E2E_SIGN_IN !== '1', 'Requires isolated sign-in providers');

for (const provider of [
  { id: 'google', name: 'Google', origin: 'https://accounts.google.com/o/oauth2/v2/auth' },
  { id: 'kaderblick', name: 'Kaderblick', origin: 'https://kaderblick.de/trainingsmanager-anmeldung' }
]) {
  test(`signs in with ${provider.name} and opens the training workspace`, async ({ page, baseURL }) => {
    await page.route(new URL(`/api/auth/${provider.id}/start`, baseURL).href + '?*', async route => {
      const start = await route.fetch({ maxRedirects: 0 });
      expect(start.status()).toBe(303);
      const request = new URL(start.headers().location);
      expect(request.origin + request.pathname).toBe(provider.origin);
      expect(request.searchParams.get('code_challenge_method')).toBe('S256');
      expect(request.searchParams.get('code_challenge')).toMatch(/^[a-zA-Z0-9_-]{43}$/);
      const callback = new URL(`/api/auth/${provider.id}/callback`, baseURL);
      callback.searchParams.set('state', request.searchParams.get('state'));
      callback.searchParams.set('code', randomUUID());
      await route.fulfill({ response: start, headers: { ...start.headers(), location: callback.href } });
    });

    await page.goto('/login');
    const signIn = page.getByRole('link', { name: `Mit ${provider.name} anmelden` });
    if (provider.id === 'kaderblick') {
      const logo = signIn.getByRole('img', { name: 'Kaderblick' });
      await expect(logo).toBeVisible();
      await expect.poll(() => logo.evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
    }
    const finish = page.waitForResponse(response => response.url().endsWith(`/api/auth/${provider.id}/finish`));
    const workspace = page.waitForResponse(response => response.url().endsWith('/api/training-workspace') && response.ok());
    await signIn.click();
    expect((await finish).status()).toBe(200);
    await workspace;
    await expect(page).toHaveURL(/\/home$/);
    expect((await page.request.post(`/api/auth/${provider.id}/finish`)).status()).toBe(401);
  });
}
