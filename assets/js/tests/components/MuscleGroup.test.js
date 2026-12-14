import { mount } from '@vue/test-utils';
import MuscleGroup from '../../components/MuscleGroup.vue';


describe('Muscle.vue', () => {
  let wrapper;
  beforeEach(() => {
    wrapper = mount(
      MuscleGroup, {
        props: {
          muscleGroup: {
            id: 1234,
            name: "Test Muscle Group",
            seoLink: "test_muscle_group_seo_link"
          }
        },
      }
    );
  });

  test('Test component is loaded', () => {
    expect(wrapper.find('#muscle_group_name').text()).toBe('Test Muscle Group');
    expect(wrapper.find('#muscle_group_seo_link').text()).toBe('test_muscle_group_seo_link');
  });
});
