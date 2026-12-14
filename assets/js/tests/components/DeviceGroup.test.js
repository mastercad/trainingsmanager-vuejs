import { mount } from '@vue/test-utils';
import DeviceGroup from '../../components/DeviceGroup.vue';



describe('DeviceGroup.vue', () => {
  let wrapper;
  beforeEach(() => {
    wrapper = mount(
      DeviceGroup, {
        props: {
          deviceGroup: {
            id: 1234,
            name: "Test Device Group"
          }
        },
      }
    );
  });

  test('Test component is loaded', () => {
    expect(wrapper.find('#device_group_name').text()).toBe('Test Device Group');
  });
});
