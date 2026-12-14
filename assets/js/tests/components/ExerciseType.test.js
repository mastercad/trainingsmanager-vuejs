import { mount } from '@vue/test-utils';
import ExerciseType from '../../components/ExerciseType.vue';



describe('ExerciseType.vue', () => {
  let wrapper;
  beforeEach(() => {
    wrapper = mount(
      ExerciseType, {
        props: {
          exerciseType: {
            id: 1234,
            name: "Test Exercise Type"
          }
        },
      }
    );
  });

  test('Test component is loaded', () => {
    expect(wrapper.find('#exercise_type_name').text()).toBe('Test Exercise Type');
  });
});
