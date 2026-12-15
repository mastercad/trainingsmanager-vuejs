jest.mock('../../controllers/trainingWorkspace', () => ({ __esModule: true, default: { deviceExercises: jest.fn().mockResolvedValue({ data: [] }) } }));
import Vue from 'vue';
import Vuex from 'vuex';
import { mount } from '@vue/test-utils';
import Device from '../../components/Device.vue';

Vue.use(Vuex);

let actions, store, storeParams;

beforeEach(() => {
  actions = {};
  actions['devices/loadImages'] = jest.fn();

  store = new Vuex.Store({
    actions
  });
});

describe('Device.vue', () => {
  let wrapper;
  beforeEach(() => {
    wrapper = mount(
      Device, {
        props: {
          device: {
            id: 1234,
            name: "Test Device"
          },
          possibleDeviceOptions: []
        },
        global: { mocks: { $store: store } }
      }
    );

    storeParams = {
      commit: store.commit,
      dispatch: store.dispatch,
      getters: store.getters,
      rootGetters: store.getters,
      rootState: store.state,
      state: store.state
    };
  });

  test('Test component is loaded', () => {
    expect(wrapper.find('#device_name').text()).toBe('Test Device');
    expect(actions['devices/loadImages']).toBeCalledTimes(1);
    expect(actions['devices/loadImages']).toHaveBeenCalledWith(
      storeParams,
      1234
    );
  });
});
