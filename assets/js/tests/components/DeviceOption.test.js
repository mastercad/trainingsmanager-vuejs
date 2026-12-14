import { mount } from '@vue/test-utils';
import DeviceOption from '../../components/DeviceOption.vue';



describe('DeviceOption.vue', () => {
  let wrapper;
  beforeEach(() => {
    wrapper = mount(
        DeviceOption, {
        props: {
          deviceOption: {
            id: 1234,
            name: "Test Device Option",
            defaultValue: 4321
          }
        },
      }
    );
  });

  test('Test component is loaded', () => {
    expect(wrapper.find('#device_option_name').text()).toBe('Test Device Option');
    expect(wrapper.find('#device_option_default_value').text()).toBe('4321');
  });
});
