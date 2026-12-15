jest.mock('../../../images/training-hero.webp', () => '/test-training-hero.webp');
import { mount } from '@vue/test-utils';
import Exercises from '../../views/Exercises.vue';

const exercise = {
  id: 21, name: 'Kabelrudern', previewPicturePath: 'kabelrudern.jpg',
  exerciseXDevices: [{ device: '/api/devices/7/images' }],
  exerciseXExerciseType: [{ exerciseType: { name: 'Krafttraining' } }]
};

function catalog(overrides = {}, managing = false) {
  return mount(Exercises, {
    props: { managing },
    global: {
      mocks: { $store: { dispatch: jest.fn().mockResolvedValue(null), getters: { 'devices/devices': [{ id: 7, name: 'Kabelzug' }], 'exercises/exercises': [exercise, { id: 22, name: 'Liegestütz', exerciseXDevices: [] }], ...overrides } } },
      stubs: {
        BIcon: true,
        BListGroup: { template: '<div><slot /></div>' },
        BListGroupItem: { template: '<a><slot /></a>' },
        VueSimpleContextMenu: true,
        Exercise: true,
        ExerciseEdit: true
      }
    }
  });
}

it('opens the existing exercise editor from a visible button using one activation', async () => {
  const wrapper = catalog({}, true);
  expect(wrapper.find('.exercise-goals').exists()).toBe(false);
  expect(wrapper.find('.exercise-gallery').exists()).toBe(false);
  await wrapper.get('button[aria-label="Kabelrudern bearbeiten"]').trigger('click');
  expect(wrapper.findComponent({ name: 'ExerciseEditView' }).exists() || wrapper.find('exercise-edit-stub').exists()).toBe(true);
  wrapper.unmount();
});

it('combines name and equipment filters and can recover from no matches', async () => {
  const wrapper = catalog({}, true);
  await wrapper.get('#exercise-search').setValue('LIEGESTÜTZ');
  await wrapper.get('#exercise-device').setValue('Kabelzug');
  expect(wrapper.text()).toContain('Keine passenden Übungen');
  await wrapper.get('[data-reset-filters]').trigger('click');
  expect(wrapper.get('.exercise-admin-list').text()).toContain('Liegestütz');
  expect(wrapper.text()).toContain('2 Übungen');
  await wrapper.get('#exercise-device').setValue('Kabelzug');
  expect(wrapper.text()).toContain('Kabelrudern');
  expect(wrapper.text()).not.toContain('Liegestütz');
  wrapper.unmount();
});

it('opens the exercise details and restores the filtered catalog on return', async () => {
  jest.useFakeTimers();
  const wrapper = catalog();
  await wrapper.get('#exercise-search').setValue('Kabel');
  await wrapper.get('button[aria-label="Kabelrudern ansehen"]').trigger('click');
  await wrapper.vm.$nextTick();
  expect(wrapper.find('exercise-stub').exists()).toBe(true);
  await wrapper.get('[data-catalog-back]').trigger('click');
  expect(wrapper.get('#exercise-search').element.value).toBe('Kabel');
  expect(wrapper.text()).not.toContain('Liegestütz');
  wrapper.unmount();
  jest.useRealTimers();
});

it('distinguishes a failed request from an empty catalog and offers a retry', async () => {
  const wrapper = catalog({ 'exercises/exercises': [], 'exercises/hasError': true });
  const dispatch = wrapper.vm.$store.dispatch;
  expect(wrapper.get('[role="alert"]').text()).toContain('konnten nicht geladen werden');
  expect(wrapper.text()).not.toContain('Noch keine Übungen vorhanden');
  dispatch.mockClear();
  await wrapper.get('[role="alert"] button').trigger('click');
  expect(dispatch).toHaveBeenCalledWith('exercises/findAll');
  wrapper.unmount();
});

it('starts with training goals and opens only the exercises for the chosen goal', async () => {
  const wrapper = catalog();
  expect(wrapper.find('.exercise-library-list').exists()).toBe(false);
  await wrapper.get('[data-goal="strength"]').trigger('click');
  expect(wrapper.get('.exercise-library-list').text()).toContain('Kabelrudern');
  expect(wrapper.get('.exercise-library-list').text()).not.toContain('Liegestütz');
  expect(wrapper.find('.exercise-library-list .exercise-library-edit').exists()).toBe(false);
  wrapper.unmount();
});

it('shows existing preview images and removes a broken preview while retaining its exercise', async () => {
  const wrapper = catalog();
  await wrapper.get('#exercise-search').setValue('Kabel');
  const preview = wrapper.get('.exercise-gallery img');
  expect(preview.attributes('src')).toBe('/images/content/dynamic/exercises/21/kabelrudern.jpg');
  await preview.trigger('error');
  expect(wrapper.find('.exercise-gallery img').exists()).toBe(false);
  expect(wrapper.get('[aria-label="Kabelrudern ansehen"]').exists()).toBe(true);
  wrapper.unmount();
});

it('keeps the editor and management menu unavailable in discovery, including after opening details', async () => {
  const wrapper = catalog();
  expect(wrapper.find('#exercisesContextMenu').exists()).toBe(false);
  await wrapper.get('[data-goal="strength"]').trigger('click');
  await wrapper.get('[aria-label="Kabelrudern ansehen"]').trigger('click');
  expect(wrapper.find('exercise-stub').exists()).toBe(true);
  expect(wrapper.text()).not.toContain('Bearbeiten');
  wrapper.unmount();
});
