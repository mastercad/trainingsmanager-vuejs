const { test, expect } = require('@playwright/test');

const records = [
  ['/admin/muscle', 'muscles', 'Muskel hinzufügen', 'muscle_name'],
  ['/admin/muscle-groups', 'muscle_groups', 'Gruppe hinzufügen', 'muscle_group_name'],
  ['/admin/devices', 'devices', 'Gerät hinzufügen', 'device_name'],
  ['/admin/device-groups', 'device_groups', 'Gruppe hinzufügen', 'device_group_name'],
  ['/admin/device-options', 'device_options', 'Option hinzufügen', 'device_option_name'],
  ['/admin/exercises', 'exercises', 'Übung hinzufügen', 'exercise_name'],
  ['/admin/exercise-types', 'exercise_types', 'Übungstyp hinzufügen', 'exercise_type_name'],
  ['/admin/exercise-options', 'exercise_options', 'Option hinzufügen', 'exercise_option_name'],
  ['/admin/training-plan-layouts', 'training_plan_layouts', 'Vorlage hinzufügen', 'training_plan_layout_name']
];

async function prepare(page, resource, initialRecord = null) {
  await page.addInitScript(() => {
    localStorage.setItem('isAuthenticated', 'true');
    localStorage.setItem('token', 'test.' + btoa(JSON.stringify({ roles: ['ROLE_ADMIN'] })) + '.test');
  });
  const base = '/api/' + resource;
  const calls = [];
  let record = initialRecord;
  let rejected = false;

  await page.route('**/api/**', route => {
    const req = route.request();
    const method = req.method();
    const path = new URL(req.url()).pathname;
    if (resource === 'training_plans' && path === '/api/training_plan_layouts') {
      return route.fulfill({ json: [{ id: 1, name: 'Normal' }, { id: 2, name: 'Split' }] });
    }
    if (resource === 'training_plans' && path === '/api/users') {
      return route.fulfill({ json: [{ id: 'editor-user', firstName: 'Alex', lastName: 'Test' }] });
    }
    if (path === base) {
      if (method === 'GET') return route.fulfill({ json: record ? [record] : [] });
      if (method === 'POST') {
        record = { parent: null, ...req.postDataJSON(), id: 41 };
        calls.push(method);
        return route.fulfill({ status: 201, json: record });
      }
    }
    if (path === base + '/41') {
      if (method === 'GET') return route.fulfill({ json: record });
      if (method === 'PUT') {
        if (!rejected) {
          rejected = true;
          calls.push('failed PUT');
          return route.fulfill({ status: 422, json: { message: 'Testfehler beim Speichern' } });
        }
        record = { ...record, ...req.postDataJSON() };
        calls.push(method);
        return route.fulfill({ json: record });
      }
      if (method === 'DELETE') {
        record = null;
        calls.push(method);
        return route.fulfill({ status: 204 });
      }
    }
    if (method !== 'GET') return route.abort();
    return route.fulfill({ json: [] });
  });

  return calls;
}

for (const [url, resource, action, field] of records) {
  test(`administration record matrix: ${resource} creates, rejects and retries an edit, then deletes`, async ({ page }) => {
    const calls = await prepare(page, resource);
    await page.goto(url);

    await page.getByRole('button', { name: action, exact: true }).click();
    const name = page.locator('#' + field);
    await name.fill('Matrixübung');
    await page.getByRole('button', { name: /^Anlegen$/ }).click();
    await expect.poll(() => calls.at(-1)).toBe('POST');
    const catalogBack = page.getByRole('button', { name: 'Zurück zu den Übungen' });
    if (resource === 'exercises') await catalogBack.click();
    const edit = page.getByRole('button', { name: 'Matrixübung bearbeiten' });
    await expect(edit).toBeVisible();

    await edit.click();
    await name.fill('Korrigierter Eintrag');
    await page.getByRole('button', { name: 'Änderungen speichern', exact: true }).click();
    await expect.poll(() => calls.at(-1)).toBe('failed PUT');
    await expect(name).toHaveValue('Korrigierter Eintrag');
    await page.getByRole('button', { name: 'Änderungen speichern', exact: true }).click();
    await expect.poll(() => calls.at(-1)).toBe('PUT');
    if (resource === 'exercises') await catalogBack.click();
    const updated = page.getByRole('button', { name: 'Korrigierter Eintrag bearbeiten' });
    await expect(updated).toBeVisible();

    await updated.click();
    page.on('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: /^(Löschen|Delete)$/ }).click();
    await expect.poll(() => calls.at(-1)).toBe('DELETE');
    if (resource === 'exercises' && await catalogBack.isVisible()) await catalogBack.click();
    await expect(updated).toHaveCount(0);
    expect(calls).toEqual(['POST', 'failed PUT', 'PUT', 'DELETE']);
  });
}

test('administration record matrix: contacts create, reject and retry an edit, then delete', async ({ page }) => {
  const calls = await prepare(page, 'contacts');
  await page.goto('/admin/contacts');

  const form = page.locator('form.tm-contact-form');
  await form.getByLabel('Vorname').fill('Tom');
  await form.getByLabel('Nachname').fill('Test');
  await form.getByLabel('E-Mail-Adresse').fill('tom@example.test');
  await form.getByRole('button', { name: 'Kontakt anlegen' }).click();
  await expect(page.getByText('Tom Test tom@example.test', { exact: true })).toBeVisible();
  const contact = page.locator('.card').filter({ has: page.getByRole('button', { name: 'Kontakt löschen' }) });
  await contact.getByLabel('Vorname').fill('Max');
  await contact.getByRole('button', { name: 'Änderungen speichern' }).click();
  await expect.poll(() => calls.at(-1)).toBe('failed PUT');
  await expect(contact.getByLabel('Vorname')).toHaveValue('Max');
  await contact.getByRole('button', { name: 'Änderungen speichern' }).click();
  await expect(page.getByText('Max Test tom@example.test', { exact: true })).toBeVisible();
  await contact.getByRole('button', { name: 'Kontakt löschen' }).click();
  await expect(page.getByRole('status')).toContainText('Noch keine Kontakte');
  expect(calls).toEqual(['POST', 'failed PUT', 'PUT', 'DELETE']);
});

function storedPlan(layout) {
  return { id: 41, name: 'Gespeicherter Testplan', parent: null, active: true, trainingPlanLayout: { name: layout },
    order: 0, trainingPlanXExercises: [], trainingPlanExercises: [], children: [] };
}

test('administration record matrix: deleting a stored plan dispatches deletion of that plan', async ({ page }) => {
  const calls = await prepare(page, 'training_plans', storedPlan('Normal'));
  await page.goto('/training-plans/index');
  await page.getByText('Gespeicherter Testplan', { exact: true }).click({ button: 'right' });
  await page.getByText('Löschen', { exact: true }).click();
  await expect(page.getByText('Gespeicherter Testplan', { exact: true })).toHaveCount(0);
  expect(calls).toEqual(['DELETE']);
});

test('a stored plan is created with owner and layout and restored from the list', async ({ page }) => {
  const calls = await prepare(page, 'training_plans');
  await page.goto('/training-plans/index');
  await page.getByRole('button', { name: 'Plan anlegen', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Plan speichern' })).toBeDisabled();
  await page.getByRole('textbox', { name: 'Planname' }).fill('Neuer Plan');
  await page.getByRole('combobox', { name: 'Planvorlage', exact: true }).selectOption({ label: 'Split' });
  await page.getByLabel('Konto für diesen Plan').selectOption({ label: 'Alex Test' });
  const request = page.waitForRequest(req => req.method() === 'POST' && req.url().endsWith('/api/training_plans'));
  await page.getByRole('button', { name: 'Plan speichern' }).click();
  expect((await request).postDataJSON()).toMatchObject({
    name: 'Neuer Plan', trainingPlanLayout: '/api/training_plan_layouts/2', user: '/api/users/editor-user'
  });
  await expect(page.getByText('Plan gespeichert.', { exact: true })).toBeVisible();
  expect(calls).toEqual(['POST']);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Neuer Plan bearbeiten' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Neuer Plan bearbeiten' })).toHaveCount(1);
});

for (const layout of ['Normal', 'Split']) {
  test(`editing a stored ${layout} plan can retry and keeps its relations`, async ({ page }) => {
    const plan = storedPlan(layout);
    plan.trainingPlanLayout.id = layout === 'Normal' ? 1 : 2;
    const calls = await prepare(page, 'training_plans', plan);
    await page.goto('/training-plans/index');
    await page.getByRole('button', { name: 'Gespeicherter Testplan bearbeiten' }).click();
    const name = page.getByRole('textbox', { name: 'Planname' });
    await expect(name).toHaveValue(plan.name);
    await expect(page.getByRole('combobox', { name: 'Planvorlage', exact: true }).locator('option:checked')).toHaveText(layout);
    await name.fill('Geänderter ' + layout + 'plan');
    const request = page.waitForRequest(req => req.method() === 'PUT' && req.url().endsWith('/api/training_plans/41'));
    await page.getByRole('button', { name: 'Plan speichern' }).click();
    const payload = (await request).postDataJSON();
    expect(payload).not.toHaveProperty('children');
    expect(payload).not.toHaveProperty('trainingPlanExercises');
    expect(payload).not.toHaveProperty('user');
    await expect(page.getByRole('alert').filter({ hasText: 'Der Plan' })).toContainText('konnte nicht gespeichert werden');
    await expect(name).toHaveValue('Geänderter ' + layout + 'plan');
    await page.getByRole('button', { name: 'Plan speichern' }).click();
    await expect(page.getByText('Plan gespeichert.', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Geänderter ' + layout + 'plan bearbeiten' })).toBeVisible();
    expect(calls).toEqual(['failed PUT', 'PUT']);
  });
}

for (const [url, resource, action, field] of records.filter(row => ['devices', 'exercises'].includes(row[1]))) {
  test(`administration media matrix: ${resource} reports a failed upload and refreshes the images on retry`, async ({ page }) => {
    await prepare(page, resource);
    let uploads = 0;
    await page.route('**/api/' + resource + '/images', route => {
      uploads += 1;
      expect(new URL(route.request().url()).origin).toBe(new URL(page.url()).origin);
      expect(route.request().method()).toBe('POST');
      return route.fulfill({ status: uploads === 1 ? 422 : 201, json: [] });
    });
    let imageReads = 0;
    await page.route('**/api/' + resource + '/41/images', route => {
      imageReads += 1;
      return route.fulfill({ json: [] });
    });
    await page.goto(url);
    await page.getByRole('button', { name: action, exact: true }).click();
    await page.locator('#' + field).fill('Testbild zuordnen');
    await page.getByRole('button', { name: 'Anlegen', exact: true }).click();
    if (resource === 'devices') {
      await page.getByRole('button', { name: 'Testbild zuordnen bearbeiten' }).click();
    }
    const input = page.locator('input[type="file"]');
    await expect(input).toBeVisible();
    const file = {
      name: 'test.png',
      mimeType: 'image/png',
      buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/rNcAAAAASUVORK5CYII=', 'base64')
    };
    await input.setInputFiles(file);
    await expect(page.getByRole('alert')).toContainText('Die Bilder konnten nicht hochgeladen werden.');
    const beforeRetry = imageReads;
    await input.setInputFiles([]);
    await input.setInputFiles(file);
    await expect.poll(() => uploads).toBe(2);
    await expect.poll(() => imageReads).toBeGreaterThan(beforeRetry);
    await expect(page.getByText('Die Bilder konnten nicht hochgeladen werden.', { exact: true })).toHaveCount(0);
  });
}
