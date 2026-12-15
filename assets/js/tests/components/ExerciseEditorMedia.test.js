import { mount } from '@vue/test-utils';
import ExerciseEdit from '../../components/ExerciseEdit.vue';

it('shows the linked instruction sequence alongside the existing upload control', () => {
  const wrapper = mount(ExerciseEdit, {
    props: {
      possibleDeviceOptions: [],
      possibleExerciseOptions: [],
      exercise: {
        id: 21, name: 'Kabelrudern sitzend',
        previewPicturePath: '/images/content/instructions/kabelrudern-sitzend/01-start.webp',
        exerciseXDevices: [], exerciseXExerciseType: []
      }
    },
    global: {
      mocks: { $store: { dispatch: jest.fn(), getters: {} } },
      stubs: { OptionsForEdit: true, ExerciseMuscleEditor: true }
    }
  });

  expect(wrapper.findAll('.exercise-instructions-steps img')).toHaveLength(3);
  expect(wrapper.get('input[type="file"]').exists()).toBe(true);
  wrapper.unmount();
});

it('allows editing a draft but blocks publication until its details are complete', async () => {
  const dispatch = jest.fn().mockResolvedValue(null);
  const wrapper = mount(ExerciseEdit, {
    props: {
      possibleDeviceOptions: [],
      possibleExerciseOptions: [],
      exercise: {
        id: 21, name: 'Übungsentwurf', description: '', previewPicturePath: '',
        catalogSelectable: false, exerciseXDevices: [], exerciseXExerciseType: []
      }
    },
    global: {
      mocks: { $store: { dispatch, getters: {} } },
      stubs: { OptionsForEdit: true, ExerciseMuscleEditor: true }
    }
  });

  const visibility = wrapper.get('[aria-label="Sichtbarkeit"]');
  const save = wrapper.findAll('button').find(button => button.text() === 'Änderungen speichern');
  await visibility.get('input[type="checkbox"]').setValue(true);
  expect(visibility.get('[role="status"]').text()).toContain('Anleitung, Vorschaubild, Trainingsform, Ausrüstung');
  expect(save.attributes('disabled')).toBeDefined();
  await visibility.get('input[type="checkbox"]').setValue(false);
  await save.trigger('click');
  expect(dispatch).toHaveBeenCalledWith('exercises/update', expect.objectContaining({ catalogSelectable: false }));
  expect(visibility.get('[role="alert"]').text()).toContain('konnte nicht gespeichert werden');
  wrapper.unmount();
});
