import { mount } from '@vue/test-utils';
import ExerciseOption from '../../components/ExerciseOption.vue';



describe('ExerciseOption.vue', () => {
  let wrapper;
  beforeEach(() => {
    wrapper = mount(
      ExerciseOption, {
        props: {
          exerciseOption: {
            id: 1234,
            name: "Test Exercise Option",
            defaultValue: 4321
          }
        },
      }
    );
  });

  test('Test component is loaded', () => {
    expect(wrapper.find('#exercise_option_name').text()).toBe('Test Exercise Option');
    expect(wrapper.find('#exercise_option_default_value').text()).toBe('4321');
  });
});
