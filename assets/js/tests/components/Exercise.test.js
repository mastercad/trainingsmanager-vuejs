import Vue from 'vue';
import Vuex from 'vuex';
import { mount } from '@vue/test-utils';
import Exercise from '../../components/Exercise.vue';

Vue.use(Vuex);

let actions, store, storeParams;

beforeEach(() => {
  actions = {};
  actions['exercises/loadImages'] = jest.fn();

  store = new Vuex.Store({
    actions
  });
});

describe('Exercise.vue', () => {
  let wrapper;
  beforeEach(() => {
    wrapper = mount(
      Exercise, {
        props: {
          exercise: {
            id: 1234,
            name: "Test Exercise"
          },
          possibleExerciseOptions: []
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

  test('shows a readable fallback for missing instructions and skips a missing preview', () => {
    expect(wrapper.text()).toContain('Für diese Übung ist noch keine Anleitung hinterlegt.');
    expect(wrapper.find('img').exists()).toBe(false);
  });

  test('Test component is loaded', () => {
    expect(wrapper.find('#exercise_name').text()).toBe('Test Exercise');
    expect(actions['exercises/loadImages']).toBeCalledTimes(1);
    expect(actions['exercises/loadImages']).toHaveBeenCalledWith(
      storeParams,
      1234
    );
  });
});
