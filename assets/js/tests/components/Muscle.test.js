import { mount } from '@vue/test-utils';
import Muscle from '../../components/Muscle.vue';


describe('Muscle.vue', () => {
  let wrapper;
  beforeEach(() => {
    wrapper = mount(
      Muscle, {
        props: {
          muscle: {
            id: 1234,
            name: "Test Muscle",
            seoLink: "test_muscle_seo_link"
          }
        },
      }
    );
  });

  test('Test component is loaded', () => {
    expect(wrapper.find('#muscle_name').text()).toBe('Test Muscle');
    expect(wrapper.find('#muscle_seo_link').text()).toBe('test_muscle_seo_link');
  });
});
