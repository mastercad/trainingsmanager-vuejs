import Vue from "vue";
import VueRouter from "vue-router";
import ApiAccess from "../views/ApiAccess.vue";
import AdminView from "../views/Admin.vue";
import MuscleDetails from "../views/MuscleDetails.vue";
import Home from "../views/Home.vue";
import Contacts from "../views/Contacts.vue";
import DeviceGroups from "../views/DeviceGroups.vue";
import DeviceOptions from "../views/DeviceOptions.vue";
import Devices from "../views/Devices.vue";
import Exercises from "../views/Exercises.vue";
import ExerciseOptions from "../views/ExerciseOptions.vue";
import ExerciseTypes from "../views/ExerciseTypes.vue";
import Muscles from "../views/Muscles.vue";
import MuscleGroups from "../views/MuscleGroups.vue";
import TrainingPlans from "../views/TrainingPlans.vue";
import TrainingPlanLayouts from "../views/TrainingPlanLayouts.vue";
import Login from "../views/Login.vue";
import Register from "../views/Register.vue";
import PasswordRecovery from "../views/PasswordRecovery.vue";
import NavigationMessage from "../views/NavigationMessage.vue";

import store from "../store/index.js";

Vue.use(VueRouter);

const routes = [
  { path: '/', redirect: '/home' },
  ...[
    ['/home', 'Home', 'overview'],
    ['/uebungen', 'Find an exercise', 'library'],
    ['/training', 'Workout', 'workout'],
    ['/einstieg', 'Trainingseinstieg', 'guide'],
    ['/trainingsplaene', 'My Plans', 'plans'],
    ['/verlauf', 'History', 'history']
  ].map(([path, name, workspace]) => ({ path, name, component: Home, meta: { workspace } })),
  { path: '/kalender', name: 'Training Calendar', component: Home, meta: { workspace: 'calendar', requiresAuth: true } },
  { path: '/muskeln/:id(\\d+)', name: 'Muscle anatomy', component: MuscleDetails, meta: { requiresAuth: true } },
  {
    path: '/admin',
    name: 'Admin',
    redirect: '/admin/exercises',
    meta: { requiresAdmin: true },
    component: AdminView,
    children: [
      { path: '/uebungen/finden', name: 'Exercise discovery', component: Exercises, meta: { requiresAuth: true } },
      { path: '/admin/muscle', name: 'Muscle', component: Muscles, meta: { requiresAuth: true }  },
      { path: '/admin/muscle-groups', name: 'Muscle Groups', component: MuscleGroups, meta: { requiresAuth: true } },
      { path: '/admin/devices', name: 'Devices', component: Devices, meta: { requiresAuth: true }  },
      { path: '/admin/device-groups', name: 'Device Groups', component: DeviceGroups, meta: { requiresAuth: true }  },
      { path: '/admin/device-options', name: 'Device Options', component: DeviceOptions, meta: { requiresAuth: true }  },
      { path: '/admin/exercises', name: 'Exercises', component: Exercises, props: { managing: true }, meta: { requiresAuth: true }  },
      { path: '/admin/exercise-types', name: 'Exercise Types', component: ExerciseTypes, meta: { requiresAuth: true }  },
      { path: '/admin/exercise-options', name: 'Exercise Options', component: ExerciseOptions, meta: { requiresAuth: true } },
      { path: '/admin/training-plan-layouts', name: 'Training Plan Layouts', component: TrainingPlanLayouts, meta: { requiresAuth: true } },
      { path: '/admin/contacts', name: 'Contacts', component: Contacts, meta: { requiresAuth: true }  },
      { path: '/authentication_token', name: 'Generate Token', component: ApiAccess },
      { path: '/api', name: 'API Documentation', meta: {openBlank: true} }
    ]
  },
  {
    path: '/training-plans',
    name: 'Training Plans',
    redirect: '/training-plans/index',
    meta: { requiresAdmin: true },
    component: AdminView,
    children: [
      { path: '/training-plans/index', name: 'Overview Training Plans', component: TrainingPlans, meta: { requiresAuth: true }  },
    ]
  },
  {
    path: '/users',
    name: 'Users',
    redirect: '/login',
    component: AdminView,
    children: [
      { path: '/login', name: 'Login', component: Login },
      { path: '/logout', name: 'Logout', beforeEnter() { store.dispatch('security/logout'); } },
      { path: '/register', name: 'Register', component: Register },
      { path: '/passwort-vergessen', name: 'Request password', component: PasswordRecovery },
      { path: '/passwort-neu', name: 'Reset password', component: PasswordRecovery, props: { reset: true } }
    ]
  },
  { path: '/profil', name: 'Profile', component: () => import('../views/Profile.vue'), meta: { requiresAuth: true } },
  { path: '/profil/kaderblick-freigabe', name: 'Approve Kaderblick', component: () => import('../views/Profile.vue'), props: { approve: true }, meta: { requiresAuth: true } },
  { path: '/kein-zugriff', name: 'Forbidden', component: NavigationMessage, props: { forbidden: true } },
  { path: '*', name: 'Not found', component: NavigationMessage }
];

store.dispatch('security/onReload', {
  isAuthenticated: localStorage.getItem('isAuthenticated'),
  user: localStorage.getItem('user'),
  token: localStorage.getItem('token'),
  refreshToken: localStorage.getItem('refreshToken')
});

let router = new VueRouter({
  base: '/', // process.env.BASE_URL,
  mode: "history",
  routes: routes
});

router.beforeEach((to, from, next) => {
  if (to.path === '/trainingsplaene' && to.query.ansicht === 'calendar') {
    next({ path: '/kalender', query: typeof to.query.plan === 'string' ? { plan: to.query.plan } : {}, replace: true });
    return;
  }

  const requiresAdmin = to.matched.some(record => record.meta.requiresAdmin);
  const requiresAuth = requiresAdmin || to.matched.some(record => record.meta.requiresAuth);
  if (requiresAuth && !store.getters["security/isAuthenticated"]) {
    next({ path: "/login", query: { redirect: to.fullPath } });
  } else if (requiresAdmin && !store.getters["security/hasRole"]("ROLE_ADMIN")) {
    next({ name: "Forbidden" });
  } else {
    next();
  }
});

export default router;
