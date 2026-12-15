/* global process:readonly */
/*
 * Welcome to your app's main JavaScript file!
 *
 * We recommend including the built version of this JavaScript file
 * (and its CSS file) in your base layout (base.html.twig).
 */

// any CSS you import will output into a single css file (app.css in this case)
import axios from "axios";
import Vue from 'vue';

Vue.config.devtools = process.env.NODE_ENV !== "production";

import App from './components/App.vue';
import AppLink from "./components/AppLink.vue";
import router from './router/index.js';
import store from "./store/index.js";
import { BootstrapVue, IconsPlugin, DropdownPlugin } from 'bootstrap-vue';
import { library } from '@fortawesome/fontawesome-svg-core';
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome';
import { faPlus } from '@fortawesome/free-solid-svg-icons';
import { faJs, faVuejs } from '@fortawesome/free-brands-svg-icons';
import VueSimpleContextMenu from "vue-simple-context-menu";
import VueFormWizard  from 'vue-form-wizard';

import 'bootstrap/dist/css/bootstrap.css';
import 'bootstrap-vue/dist/bootstrap-vue.css';
import 'vue-form-wizard/dist/vue-form-wizard.min.css';
import './../styles/app.css';
import "./../styles/training-workspace.css";

library.add(faPlus, faJs, faVuejs);

Vue.component('VueSimpleContextMenu', VueSimpleContextMenu);
Vue.component('FontAwesomeIcon', FontAwesomeIcon);
Vue.component('AppLink', AppLink);

Vue.use(BootstrapVue);
Vue.use(IconsPlugin);
Vue.use(DropdownPlugin);
Vue.use(VueFormWizard);

axios.defaults.withCredentials = true;

const storedCredential = value => typeof value === 'string' && !['', 'null', 'undefined'].includes(value) ? value : null;
let pendingRefresh = null;

async function returnToLogin() {
  const { path, fullPath } = router.currentRoute;
  await store.dispatch('security/clearUserData');
  if (path !== '/login') await router.replace({ path: '/login', query: { reason: 'session', redirect: fullPath } });
}

axios.interceptors.response.use(response => response, async error => {
  const request = error.config;
  if (error.response?.status !== 401 || !request || request.url === '/api/login_check'
    || !store.getters['security/isAuthenticated']) throw error;

  const generation = store.state.security.sessionGeneration;
  if (request._sessionGeneration !== generation) throw error;
  const refreshToken = storedCredential(store.getters['security/refreshToken']);
  if (request._retry || !refreshToken) {
    await returnToLogin();
    throw error;
  }

  request._retry = true;
  const token = storedCredential(store.getters['security/accessToken']);
  if (token && request.headers?.Authorization !== 'Bearer ' + token) return axios(request);

  if (pendingRefresh?.generation !== generation) {
    const refresh = { generation, result: store.dispatch('security/refresh', refreshToken) };
    pendingRefresh = refresh;
    refresh.result = refresh.result.finally(() => {
      if (pendingRefresh === refresh) pendingRefresh = null;
    });
  }

  let renewed;
  try {
    renewed = await pendingRefresh.result;
  } catch (refreshError) {
    if (store.state.security.sessionGeneration === generation
      && [400, 401, 403, 422].includes(refreshError.response?.status)) await returnToLogin();
    throw refreshError;
  }

  if (store.state.security.sessionGeneration !== generation) throw error;
  if (!renewed) {
    await returnToLogin();
    throw error;
  }

  return axios(request);
});

axios.interceptors.request.use(config => {
  config._sessionGeneration = store.state.security.sessionGeneration;
  const token = storedCredential(store.getters['security/accessToken']);
  if (token) config.headers.Authorization = 'Bearer ' + token;
  return config;
});

const app = new Vue({
  components: { App },
  render: h => h(App),
  router,
  store
});

app.$mount('#app');
