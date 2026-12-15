jest.mock('../../../images/training-hero.webp', () => '/test-training-hero.webp');
jest.mock('../../controllers/trainingWorkspace', () => ({
  __esModule: true, default: { load: jest.fn(), catalog: jest.fn(), starters: jest.fn(), save: jest.fn(),
    loadDemo: jest.fn(), saveDemo: jest.fn(), deleteDemo: jest.fn() }
}));

import { flushPromises, mount } from '@vue/test-utils';
import Workspace from '../../views/Home.vue';
import api from '../../controllers/trainingWorkspace';

const empty = {
  plan: { name: 'Mein Training', items: [] }, session: null, history: [],
  programs: [], activeProgramId: null, weeklyGoal: 0
};

function render(section = 'plans', authenticated = true) {
  return mount(Workspace, {
    global: {
      mocks: {
        $route: { meta: { workspace: section }, query: {} },
        $store: { getters: { 'security/isAuthenticated': authenticated } }
      },
      stubs: { PlanWorkspace: true, AppLink: { template: '<a><slot /></a>' }, BIcon: true }
    }
  });
}

const plan = {
  id: 'my-plan', name: 'Mein Plan', type: 'standard',
  units: [{ id: 'unit', name: 'Mein Plan', days: [1], items: [] }]
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  api.load.mockResolvedValue({ data: { revision: 3, document: JSON.parse(JSON.stringify(empty)) } });
  api.catalog.mockResolvedValue({ data: [] });
  api.starters.mockResolvedValue({ data: [] });
  api.loadDemo.mockResolvedValue({ data: { result: null } });
  api.saveDemo.mockResolvedValue({ data: {} });
  api.deleteDemo.mockResolvedValue({ data: {} });
});

afterEach(() => jest.useRealTimers());

it('loads before editing and saves changes to the server with the loaded revision', async () => {
  api.save.mockResolvedValue({ data: { revision: 4 } });
  const wrapper = render();
  await flushPromises();
  expect(api.save).not.toHaveBeenCalled();
  wrapper.findComponent({ name: 'PlanWorkspace' }).vm.$emit('create', plan);
  await wrapper.vm.$nextTick();
  jest.advanceTimersByTime(310);
  await flushPromises();
  expect(api.save).toHaveBeenCalledWith(3, { ...empty, programs: [plan], performanceGoals: [], calendarVersions: [] });
  wrapper.unmount();
});

it('reports a conflict and does not overwrite the newer server revision', async () => {
  api.save.mockRejectedValue({ response: { status: 409 } });
  const wrapper = render();
  await flushPromises();
  wrapper.findComponent({ name: 'PlanWorkspace' }).vm.$emit('create', plan);
  await wrapper.vm.$nextTick();
  jest.advanceTimersByTime(310);
  await flushPromises();
  expect(wrapper.get('[role=alert]').text()).toContain('anderen Gerät');
  expect(api.save).toHaveBeenCalledTimes(1);
  wrapper.unmount();
});

it('keeps the preview mounted and offers individual movements in the library and plan picker', async () => {
  const fixtures = [
    { id: 'catalog-37', name: 'Brustdrücken und Rudern', selectable: false, equipment: 'Brustpresse-Ruder-Kombigerät' },
    { id: 'catalog-79', name: 'Brustpresse sitzend', selectable: true, equipment: 'Brustpresse, Brustpresse-Ruder-Kombigerät', previewPicturePath: '/images/content/instructions/brustpresse-sitzend/01-start.webp' },
    { id: 'catalog-80', name: 'Rudern an der Maschine', selectable: true, equipment: 'Brustpresse-Ruder-Kombigerät, Rudermaschine' }
  ];
  api.catalog.mockResolvedValue({ data: fixtures });
  const library = render('library');
  await flushPromises();

  expect(library.findAll('.tm-exercise h3').map(node => node.text())).toEqual(fixtures.slice(1).map(exercise => exercise.name));
  await library.get('button[aria-label="Ausrüstung: Alle Geräte"]').trigger('click');
  await library.get('input[aria-label="Ausrüstung durchsuchen"]').setValue('kombigeraet');
  const choices = library.findAll('.tm-search-filter-options button');
  expect(choices.map(button => button.text())).toEqual(['Alle Geräte', 'Brustpresse-Ruder-Kombigerät']);
  await choices[1].trigger('click');
  expect(library.findAll('.tm-exercise')).toHaveLength(2);
  const preview = library.get('.tm-exercise-demo').element;
  library.get('.tm-exercise-instructions').element.open = true;
  expect(library.get('.tm-exercise-demo').element).toBe(preview);
  expect(preview.hidden).toBe(false);
  library.unmount();

  const plans = render();
  await flushPromises();
  expect(plans.findComponent({ name: 'PlanWorkspace' }).props('exercises').map(exercise => exercise.id)).toEqual(['catalog-79', 'catalog-80']);
  plans.unmount();
});

it('searches and combines individual training areas, forms and equipment', async () => {
  api.catalog.mockResolvedValue({ data: [
    { id: 'catalog-1', name: 'Übung eins', area: 'Brust, Schulter', style: 'Krafttraining, Mobilität', equipment: 'Kurzhantel, Trainingsmatte' },
    { id: 'catalog-2', name: 'Übung zwei', area: 'Rücken', style: 'Krafttraining', equipment: 'Kurzhantel' },
    { id: 'catalog-3', name: 'Übung drei', area: 'Allgemein', style: '', equipment: 'Keine Angabe' }
  ] });
  const library = render('library');
  await flushPromises();

  async function filter(label, placeholder, query, expected, select) {
    await library.get('button[aria-label="' + label + ': ' + placeholder + '"]').trigger('click');
    await library.get('input[aria-label="' + label + ' durchsuchen"]').setValue(query);
    const buttons = library.findAll('.tm-search-filter-options button');
    expect(buttons.map(button => button.text())).toEqual([placeholder, ...expected]);
    if (select) await buttons[1].trigger('click');
  }

  await filter('Trainingsbereich', 'Alle Bereiche', 'schulter', ['Schulter'], true);
  await filter('Trainingsform', 'Alle Trainingsformen', 'mobilitaet', ['Mobilität'], true);
  expect(library.findAll('.tm-exercise h3').map(node => node.text())).toEqual(['Übung eins']);
  await filter('Ausrüstung', 'Alle Geräte', 'xyz', [], false);
  expect(library.get('.tm-search-filter-empty').text()).toBe('Keine Treffer');
  await library.get('input[aria-label="Ausrüstung durchsuchen"]').trigger('keydown', { key: 'Escape' });
  expect(library.find('.tm-search-filter-options').exists()).toBe(false);
  await filter('Ausrüstung', 'Alle Geräte', '', ['Kurzhantel', 'Trainingsmatte'], true);
  expect(library.findAll('.tm-exercise h3').map(node => node.text())).toEqual(['Übung eins']);
  library.unmount();
});

it('shows the dashboard sections and database starter exercises to guests without fetching personal data', async () => {
  api.starters.mockResolvedValue({ data: [
    { id: 'catalog-12', name: 'Beckenheben', equipment: 'Ohne Geräte', style: 'Eigengewicht' }
  ] });
  const wrapper = render('overview', false);
  await flushPromises();

  expect(wrapper.text()).toContain('Beckenheben');
  expect(wrapper.text()).toContain('Erste Einheit finden');
  expect(wrapper.text()).not.toContain('Letzte 7 Tage');
  expect(wrapper.text()).toContain('Erste Einheit ausprobieren');
  expect(wrapper.text()).not.toContain('Keine Übungen für diese Filter gefunden');
  expect(api.load).not.toHaveBeenCalled();
  expect(api.catalog).not.toHaveBeenCalled();
  wrapper.unmount();
});

it('keeps the dashboard sections visible when the starter catalog returns an error', async () => {
  api.starters.mockRejectedValue(new Error('offline'));
  const wrapper = render('overview', false);
  await flushPromises();

  expect(wrapper.text()).toContain('Die Einstiegsübungen konnten nicht geladen werden.');
  expect(wrapper.text()).toContain('Erste Einheit finden');
  expect(wrapper.text()).not.toContain('Keine Übungen für diese Filter gefunden');
  wrapper.unmount();
});

it('shows the active plan and today’s exercises even when the training history is empty', async () => {
  const activePlan = {
    ...plan,
    units: [{
      ...plan.units[0],
      days: [new Date().getDay()],
      items: [{ id: 'catalog-12', name: 'Beckenheben' }]
    }]
  };
  api.load.mockResolvedValue({
    data: { revision: 3, document: { ...empty, programs: [activePlan], activeProgramId: activePlan.id } }
  });
  const wrapper = render('overview');
  await flushPromises();

  expect(wrapper.get('.tm-next').text()).toContain('Mein Plan');
  expect(wrapper.get('.tm-today-list').text()).toContain('Beckenheben');
  const week = wrapper.get('[aria-labelledby="training-week-title"]');
  expect(week.text()).toContain('0 von 1 geplanter Einheit abgeschlossen');
  expect(week.get('progress').attributes('value')).toBe('0');
  expect(week.text()).toContain('Nächster Termin');
  expect(api.starters).not.toHaveBeenCalled();
  wrapper.unmount();
});

it('offers a readable library preview to guests and leaves personal controls out', async () => {
  api.starters.mockResolvedValue({ data: [
    { id: 'catalog-12', name: 'Beckenheben', equipment: 'Ohne Geräte', style: 'Eigengewicht' }
  ] });
  const library = render('library', false);
  await flushPromises();

  expect(library.text()).toContain('Beckenheben');
  expect(library.text()).toContain('Anmelden und alle Übungen durchsuchen');
  expect(library.find('.tm-filter').exists()).toBe(false);
  expect(library.find('.tm-exercise button').exists()).toBe(false);
  expect(api.load).not.toHaveBeenCalled();
  library.unmount();
});

it('opens an actual example workout for a guest and does not render editing controls', async () => {
  api.starters.mockResolvedValue({ data: [
    { id: 'catalog-12', name: 'Beckenheben', equipment: 'Ohne Geräte', style: 'Eigengewicht' }
  ] });
  const training = render('workout', false);
  await flushPromises();

  expect(training.text()).toContain('Beckenheben');
  expect(training.text()).toContain('Anmelden und Training starten');
  expect(training.find('.tm-free-builder').exists()).toBe(false);
  expect(api.load).not.toHaveBeenCalled();
  training.unmount();
});

it.each([
  ['plans', 'Anmelden und Trainingspläne öffnen'],
  ['history', 'Anmelden und Verlauf öffnen']
])('guides guests on %s without exposing empty personal editing controls', async (section, action) => {
  const view = render(section, false);
  await flushPromises();
  expect(view.text()).toContain(action);
  expect(view.find('.tm-weekly-goal').exists()).toBe(false);
  expect(view.findComponent({ name: 'PlanWorkspace' }).exists()).toBe(false);
  expect(api.load).not.toHaveBeenCalled();
  view.unmount();
});

it('shows a rest day and the next scheduled unit without treating it as today’s workout', async () => {
  const next = new Date();
  next.setDate(next.getDate() + 2);
  const active = { ...plan, units: [{ ...plan.units[0], name: 'Oberkörper', days: [next.getDay()] }] };
  api.load.mockResolvedValue({
    data: { revision: 3, document: { ...empty, programs: [active], activeProgramId: active.id } }
  });
  const wrapper = render('overview');
  await flushPromises();

  expect(wrapper.get('.tm-next').text()).toContain('Heute steht keine Einheit im Plan.');
  expect(wrapper.get('.tm-next').text()).toContain('Nächster Termin');
  expect(wrapper.get('.tm-next').text()).toContain('Oberkörper');
  expect(wrapper.get('.tm-next').text()).toContain(next.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
  expect(wrapper.find('.tm-next button').exists()).toBe(false);
  wrapper.unmount();
});

it('shows how many exercises are scheduled and distinguishes a partially completed unit', async () => {
  const active = { ...plan, units: [{
    ...plan.units[0], days: [new Date().getDay()], items: [{ id: 'catalog-12', name: 'Beckenheben' }]
  }] };
  api.load.mockResolvedValue({
    data: { revision: 3, document: {
      ...empty, programs: [active], activeProgramId: active.id,
      history: [{ startedAt: Date.now() - 20000, finishedAt: Date.now(), unitId: active.units[0].id, incomplete: true, logs: [] }]
    } }
  });
  const wrapper = render('overview');
  await flushPromises();

  const today = wrapper.get('.tm-today-list');
  expect(today.text()).toContain('1 Übung');
  expect(today.text()).toContain('Teilweise absolviert');
  wrapper.unmount();
});
