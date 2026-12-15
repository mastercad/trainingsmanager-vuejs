const { randomUUID } = require('node:crypto');
const { test, expect } = require('@playwright/test');

const testOrigin = process.env.TRAINING_ADMIN_E2E_URL;
const testUser = process.env.TRAINING_ADMIN_E2E_USER;
const testPassword = process.env.TRAINING_ADMIN_E2E_PASSWORD;
test.skip(!testOrigin || !testUser || !testPassword, 'Requires the isolated administration test server and test account');
test.use({ baseURL: testOrigin });
test.describe.configure({ timeout: 90000 });
test.beforeEach(({ page }) => {
  page.setDefaultTimeout(10000);
});

async function signIn(page) {
  const marker = await page.request.get('/__training_e2e');
  expect(marker.ok()).toBe(true);
  expect(await marker.json()).toEqual({ isolated: true });
  await page.goto('/login');
  await page.getByLabel('E-Mail').fill(testUser);
  await page.locator('[autocomplete="current-password"]').fill(testPassword);
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
  const token = await page.evaluate(() => localStorage.getItem('token'));
  expect(Boolean(token)).toBe(true);
  return { Authorization: 'Bearer ' + token, Accept: 'application/json' };
}

async function accepted(response) {
  expect(response.ok(), (await response.text()).slice(0, 1000)).toBe(true);
  return response.status() === 204 ? null : response.json();
}

test('real admin plan create and edit in both layouts persist after reloading the browser', async ({ page }) => {
  const headers = await signIn(page);
  const suffix = randomUUID().slice(0, 8);
  const createdLayouts = [];
  const createdPlans = [];
  try {
    for (const kind of ['Normal', 'Split']) {
      const layout = await accepted(await page.request.post('/api/training_plan_layouts', {
        headers, data: { name: 'E2E ' + kind + ' ' + suffix }
      }));
      createdLayouts.push(layout.id);
      const name = 'E2E Plan ' + kind + ' ' + suffix;
      await page.goto('/training-plans/index');
      await page.getByRole('button', { name: 'Plan anlegen', exact: true }).click();
      await page.getByRole('textbox', { name: 'Planname' }).fill(name);
      await page.getByRole('combobox', { name: 'Planvorlage', exact: true }).selectOption({ label: layout.name });
      const account = page.getByRole('combobox', { name: 'Konto für diesen Plan', exact: true });
      const own = account.locator('option').filter({ hasText: ' · ' + testUser });
      await expect(own).toHaveCount(1);
      const userIri = await own.getAttribute('value');
      await account.selectOption(userIri);
      const creating = page.waitForResponse(response => response.request().method() === 'POST' && response.url().endsWith('/api/training_plans'));
      await page.getByRole('button', { name: 'Plan speichern' }).click();
      const plan = await accepted(await creating);
      expect(plan.id).toEqual(expect.any(Number));
      createdPlans.push(plan.id);
      await expect(page.getByText('Plan gespeichert.', { exact: true })).toBeVisible();

      await page.reload();
      await page.getByRole('button', { name: name + ' bearbeiten' }).click();
      await expect(page.getByRole('textbox', { name: 'Planname' })).toHaveValue(name);
      await expect(page.getByRole('combobox', { name: 'Planvorlage', exact: true }).locator('option:checked')).toHaveText(layout.name);
      await page.getByRole('textbox', { name: 'Planname' }).fill(name + ' korrigiert');
      const updating = page.waitForResponse(response => response.request().method() === 'PUT' && response.url().endsWith('/api/training_plans/' + plan.id));
      await page.getByRole('button', { name: 'Plan speichern' }).click();
      await accepted(await updating);
      await expect(page.getByText('Plan gespeichert.', { exact: true })).toBeVisible();
      const saved = await accepted(await page.request.get('/api/training_plans/' + plan.id, { headers }));
      expect(saved.name).toBe(name + ' korrigiert');
      expect(saved.trainingPlanLayout.id).toBe(layout.id);
    }
  } finally {
    for (const id of createdPlans) await accepted(await page.request.delete('/api/training_plans/' + id, { headers, timeout: 5000 }));
    for (const id of createdLayouts) {
      await accepted(await page.request.get('/api/training_plan_layouts/' + id, { headers, timeout: 5000 }));
      await accepted(await page.request.delete('/api/training_plan_layouts/' + id, { headers, timeout: 5000 }));
    }
  }
});

const image = {
  name: 'isolierter-test.png',
  mimeType: 'image/png',
  buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/rNcAAAAASUVORK5CYII=', 'base64')
};

for (const [resource, path, add, field] of [
  ['devices', '/admin/devices', 'Gerät hinzufügen', 'device_name'],
  ['exercises', '/admin/exercises', 'Übung hinzufügen', 'exercise_name']
]) {
  test(`real ${resource} image upload rejects text and stores the valid retry on the saved record`, async ({ page }) => {
    const headers = await signIn(page);
    const name = 'E2E Bild ' + randomUUID();
    let record;
    let group;
    const related = resource === 'devices' ? 'device_groups' : 'exercise_types';
    const relation = resource === 'devices' ? 'deviceXDeviceGroups' : 'exerciseXExerciseType';
    const key = resource === 'devices' ? 'deviceGroup' : 'exerciseType';
    const dropdown = resource === 'devices' ? '#device_device_group' : '#exercise_type';
    const pick = resource === 'devices' ? '#device_group_' : '#exercise_type_';
    try {
      group = await accepted(await page.request.post('/api/' + related, {
        headers, data: { name }
      }));
      await page.goto(path);
      await page.getByRole('button', { name: add, exact: true }).click();
      await page.locator('#' + field).fill(name);
      const creating = page.waitForResponse(response => response.request().method() === 'POST' && response.url().endsWith('/api/' + resource));
      await page.getByRole('button', { name: 'Anlegen', exact: true }).click();
      record = await accepted(await creating);
      expect(record.id).toEqual(expect.any(Number));
      await page.reload();
      if (resource === 'devices') {
        await page.getByRole('button', { name: name + ' bearbeiten' }).click();
      } else {
        await page.getByRole('searchbox').first().fill(name);
        await page.getByRole('button', { name: name + ' bearbeiten' }).click();
      }
      const file = page.locator('input[type="file"]');
      await file.setInputFiles({ name: 'keine-abbildung.txt', mimeType: 'text/plain', buffer: Buffer.from('Text') });
      await expect(page.getByText('Die Bilder konnten nicht hochgeladen werden.', { exact: true })).toBeVisible();
      await file.setInputFiles([]);
      const upload = page.waitForResponse(response => response.request().method() === 'POST' && response.url().endsWith('/api/' + resource + '/images'));
      await file.setInputFiles(image);
      await accepted(await upload);
      await page.locator(dropdown + ' button').first().click();
      await page.locator(pick + group.id).click();
      const stored = page.waitForResponse(response => response.request().method() === 'PUT' && response.url().endsWith('/api/' + resource + '/' + record.id));
      await page.getByRole('button', { name: 'Änderungen speichern', exact: true }).click();
      await accepted(await stored);
      const persisted = await accepted(await page.request.get('/api/' + resource + '/' + record.id, { headers }));
      const linked = persisted[relation][0][key];
      expect(typeof linked === 'string' ? linked : linked.id).toBe(
        typeof linked === 'string' ? '/api/' + related + '/' + group.id : group.id
      );
      const urls = await accepted(await page.request.get('/api/' + resource + '/' + record.id + '/images', { headers }));
      const saved = urls.find(url => url.includes('/' + resource + '/' + record.id + '/') && url.endsWith('.png'));
      expect(saved).toBeTruthy();
      const response = await page.request.get(saved, { headers });
      expect(response.ok()).toBe(true);
      expect(await response.body()).toEqual(image.buffer);
      const fileName = new URL(saved, page.url()).pathname.split('/').pop();
      const deleteUrl = '/api/' + resource + '/' + record.id + '/image/' + encodeURIComponent(Buffer.from(fileName).toString('base64'));
      expect(await accepted(await page.request.delete(deleteUrl, { headers }))).toMatchObject({ success: true });
      const remainingImages = await accepted(await page.request.get('/api/' + resource + '/' + record.id + '/images', { headers }));
      expect(remainingImages).not.toContain(saved);
      expect(await accepted(await page.request.delete(deleteUrl, { headers }))).toMatchObject({ success: true });
    } finally {
      if (record) await accepted(await page.request.delete('/api/' + resource + '/' + record.id, { headers, timeout: 5000 }));
      if (group) await accepted(await page.request.delete('/api/' + related + '/' + group.id, { headers, timeout: 5000 }));
    }
  });
}

test('all registered administration collections are denied to guests and readable by administrators', async ({ page, request }) => {
  const headers = await signIn(page);
  const resources = [
    'contacts', 'device_groups', 'device_options', 'device_x_device_groups',
    'device_x_device_options', 'devices', 'exercise_options', 'exercise_types',
    'exercise_x_devices', 'exercise_x_device_options', 'exercise_x_exercise_options',
    'exercise_x_exercise_types', 'exercises', 'muscle_groups', 'muscles',
    'training_diaries', 'training_plan_layouts', 'training_plans', 'user_states', 'users'
  ];
  for (const resource of resources) {
    await test.step(resource, async () => {
      const path = '/api/' + resource;
      expect((await request.get(path)).status()).toBe(401);
      const response = await page.request.get(path, { headers });
      expect(response.status(), (await response.text()).slice(0, 1000)).toBe(200);
      expect(Array.isArray(await response.json())).toBe(true);
    });
  }
});

test('equipment roles and preset values persist through the administration API', async ({ page }) => {
  const headers = await signIn(page);
  const suffix = randomUUID();
  const created = [];
  const create = async (resource, data) => {
    const record = await accepted(await page.request.post('/api/' + resource, { headers, data }));
    const path = '/api/' + resource + '/' + record.id;
    created.unshift(path);
    return path;
  };
  const update = (path, data) => page.request.put(path, { headers, data }).then(accepted);
  const fetch = path => page.request.get(path, { headers }).then(accepted);

  try {
    const deviceOption = await create('device_options', { name: 'E2E Gerätestufe ' + suffix, defaultValue: '1' });
    const exerciseOption = await create('exercise_options', { name: 'E2E Wiederholungen ' + suffix, defaultValue: '8' });
    const device = await create('devices', {
      name: 'E2E Gerät ' + suffix, previewPicturePath: ''
    });
    const exercise = await create('exercises', {
      name: 'E2E Übung ' + suffix, description: '', specialFeatures: '', previewPicturePath: ''
    });
    await update(device, { deviceXDeviceOptions: [{ deviceOption, deviceOptionValue: '2' }] });
    await update(exercise, {
      exerciseXDevices: [{ device, optionalEquipment: false, alternativeEquipment: true }],
      exerciseXDeviceOptions: [{ deviceOption, deviceOptionValue: '3' }],
      exerciseXExerciseOptions: [{ exerciseOption, exerciseOptionValue: '5' }]
    });

    const savedDevice = await fetch(device);
    expect(savedDevice.deviceXDeviceOptions).toEqual([
      expect.objectContaining({ deviceOptionValue: '2' })
    ]);
    const savedExercise = await fetch(exercise);
    expect(savedExercise.exerciseXDevices).toEqual([
      expect.objectContaining({ optionalEquipment: false, alternativeEquipment: true })
    ]);
    expect(savedExercise.exerciseXDeviceOptions).toEqual([
      expect.objectContaining({ deviceOptionValue: '3' })
    ]);
    expect(savedExercise.exerciseXExerciseOptions).toEqual([
      expect.objectContaining({ exerciseOptionValue: '5' })
    ]);
  } finally {
    const failures = [];
    for (const path of created) {
      // Remove dependent records before their catalogue options.
      const response = await page.request.delete(path, { headers, timeout: 5000 });
      if (!response.ok()) failures.push([path, response.status()]);
    }
    expect(failures).toEqual([]);
  }
});

test('a muscle can be stored independently and assigned to an exercise afterwards', async ({ page }) => {
  const headers = await signIn(page);
  const suffix = randomUUID();
  let group;
  let muscle;
  let exercise;
  let loadPath;
  try {
    const groupName = 'E2E Muskelgruppe ' + suffix;
    expect((await page.request.post('/api/muscle_groups', { headers, data: { name: groupName } })).status()).toBe(422);
    group = await accepted(await page.request.post('/api/muscle_groups', {
      headers, data: { name: groupName, color: '#A85D3B' }
    }));
    muscle = await accepted(await page.request.post('/api/muscles', {
      headers, data: {
        name: 'E2E Muskel ' + suffix,
        muscleXMuscleGroups: [{ muscleGroup: '/api/muscle_groups/' + group.id, strain: 0 }]
      }
    }));
    const anatomy = await accepted(await page.request.get('/api/training-workspace/muscles/' + muscle.id, { headers }));
    expect(anatomy.name).toBe(muscle.name);
    expect(anatomy.muscleXMuscleGroups).toEqual([{ muscleGroup: { name: group.name } }]);

    exercise = await accepted(await page.request.post('/api/exercises', {
      headers, data: {
        name: 'E2E Muskeltest ' + suffix, description: '', specialFeatures: '', previewPicturePath: ''
      }
    }));
    const profilePath = '/api/training-workspace/catalog/' + exercise.id + '/muscles';
    loadPath = profilePath + '/' + muscle.id;
    expect((await page.request.put(loadPath, { headers, data: { level: 'maximal' } })).status()).toBe(422);
    expect(await accepted(await page.request.get(profilePath, { headers }))).toEqual([]);

    for (const level of ['primary', 'assisting']) {
      await accepted(await page.request.put(loadPath, { headers, data: { level } }));
      expect(await accepted(await page.request.get(profilePath, { headers }))).toEqual([
        { id: muscle.id, name: muscle.name, level }
      ]);
    }
    await accepted(await page.request.delete(loadPath, { headers }));
    expect(await accepted(await page.request.get(profilePath, { headers }))).toEqual([]);
  } finally {
    if (loadPath) await accepted(await page.request.delete(loadPath, { headers, timeout: 5000 }));
    if (exercise) await accepted(await page.request.delete('/api/exercises/' + exercise.id, { headers, timeout: 5000 }));
    if (muscle) await accepted(await page.request.delete('/api/muscles/' + muscle.id, { headers, timeout: 5000 }));
    if (group) await accepted(await page.request.delete('/api/muscle_groups/' + group.id, { headers, timeout: 5000 }));
  }
});

test('creates a shared movement in the editor and renames it without changing exercise assignments', async ({ page }) => {
  const headers = await signIn(page);
  const label = 'Seitlicher Zug ' + randomUUID().slice(0, 8);
  const exercises = [];
  try {
    await page.goto('/admin/exercises');
    await page.getByRole('button', { name: 'Übung hinzufügen' }).click();
    await page.getByRole('button', { name: 'Bewegungsmuster verwalten' }).click();
    const dialog = page.getByRole('dialog', { name: 'Bewegungsmuster verwalten' });
    await dialog.getByLabel('Bezeichnung').fill(label);
    const created = page.waitForResponse(response => response.url().endsWith('/api/movement-patterns') && response.request().method() === 'POST');
    await dialog.getByRole('button', { name: 'Bewegungsmuster speichern' }).click();
    const pattern = await accepted(await created);
    await expect(page.getByLabel('Bewegungsmuster', { exact: true })).toHaveValue(pattern.value);

    for (const suffix of ['am Kabel', 'mit Band']) {
      const exercise = await accepted(await page.request.post('/api/exercises', { headers, data: {
        name: label + ' ' + suffix, description: '', specialFeatures: '', previewPicturePath: '', movementPattern: pattern.value
      } }));
      exercises.push(exercise.id);
    }

    await page.getByRole('button', { name: 'Bewegungsmuster verwalten' }).click();
    await dialog.getByLabel('Bezeichnung').fill(label + ' präzisiert');
    const changed = page.waitForResponse(response => response.url().endsWith('/api/movement-patterns/' + pattern.value) && response.request().method() === 'PATCH');
    await dialog.getByRole('button', { name: 'Bewegungsmuster speichern' }).click();
    await accepted(await changed);
    await expect(page.getByLabel('Bewegungsmuster', { exact: true }).locator('option:checked')).toHaveText(label + ' präzisiert');

    const catalog = await accepted(await page.request.get('/api/training-workspace/catalog', { headers }));
    for (const id of exercises) {
      expect(catalog.find(exercise => exercise.id === 'catalog-' + id)).toMatchObject({
        movement: pattern.value, movementLabel: label + ' präzisiert'
      });
    }
  } finally {
    for (const id of exercises) await accepted(await page.request.delete('/api/exercises/' + id, { headers }));
  }
});
