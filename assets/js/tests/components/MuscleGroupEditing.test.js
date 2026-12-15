import { shallowMount } from '@vue/test-utils';
import MuscleGroupEdit from '../../components/MuscleGroupEdit.vue';
jest.mock('verte/dist/verte.css', () => ({}));

it('initializes the existing muscle group and sends its details to the update action', async () => {
  const muscleGroup = { id: 8, name: 'Oberer Rücken', seoLink: 'oberer-ruecken', color: '#556d72' };
  const dispatch = jest.fn().mockResolvedValue(muscleGroup);
  const wrapper = shallowMount(MuscleGroupEdit, {
    props: { muscleGroup },
    global: { mocks: { $store: { dispatch } } }
  });

  expect(wrapper.vm.origMuscleGroup).toEqual(muscleGroup);
  await wrapper.vm.updateMuscleGroup();
  expect(dispatch).toHaveBeenCalledWith('muscleGroups/update', muscleGroup);
  wrapper.unmount();
});
