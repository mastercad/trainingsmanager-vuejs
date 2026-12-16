<template>
  <div class="tm-shell">
    <a
      class="tm-skip"
      href="#main-content"
    >Zum Inhalt</a>
    <aside class="tm-sidebar">
      <app-link
        class="tm-brand"
        to="/home"
      >
        <span class="tm-mark"><b-icon
          aria-hidden="true"
          icon="lightning-charge-fill"
        /></span>
        <span>Trainingsmanager<small>Dein Training im Alltag</small></span>
      </app-link>
      <nav
        class="tm-navigation"
        aria-label="Hauptnavigation"
      >
        <app-link
          v-for="item in navigationLinks"
          :key="item.path"
          :to="item.path"
        >
          <b-icon
            aria-hidden="true"
            :icon="item.icon"
          /><span>{{ item.label }}</span>
        </app-link>
      </nav>
      <div class="tm-account">
        <details
          v-if="administrator"
          class="tm-manage"
        >
          <summary>
            <b-icon
              aria-hidden="true"
              icon="gear"
            /> <span>Verwaltung</span>
          </summary>
          <app-link to="/training-plans/index">
            Gespeicherte Pläne
          </app-link>
          <app-link
            v-for="item in adminLinks"
            :key="item.path"
            :to="item.path"
          >
            {{ item.label }}
          </app-link>
          <a
            href="/api"
            target="_blank"
            rel="noopener"
          >API-Dokumentation</a>
        </details>
        <details
          v-if="authenticated"
          class="tm-account-menu"
        >
          <summary>Konto</summary>
          <app-link to="/profil">
            Mein Profil
          </app-link>
          <app-link to="/passwort-vergessen">
            Passwort ändern
          </app-link>
          <button
            type="button"
            class="tm-link"
            @click="logout"
          >
            Abmelden
          </button>
        </details>
        <app-link
          v-else
          to="/login"
        >
          <b-icon
            aria-hidden="true"
            icon="person-circle"
          /> Anmelden
        </app-link>
      </div>
    </aside>
    <main
      id="main-content"
      class="tm-main"
      tabindex="-1"
    >
      <router-view :key="$route.meta.workspace ? 'training-workspace' : $route.path" />
    </main>
  </div>
</template>

<script>
const adminLinks = [
  ['/admin/exercises', 'Übungen'], ['/admin/exercise-types', 'Übungstypen'],
  ['/admin/exercise-options', 'Übungsoptionen'], ['/admin/devices', 'Geräte'],
  ['/admin/device-groups', 'Gerätegruppen'], ['/admin/device-options', 'Geräteoptionen'],
  ['/admin/muscle', 'Muskeln'], ['/admin/muscle-groups', 'Muskelgruppen'],
  ['/admin/training-plan-layouts', 'Planvorlagen'], ['/admin/contacts', 'Kontakte'],
  ['/authentication_token', 'Token erstellen']
];

export default {
  name: "AppView",
  data() {
    return {
      links: [
        { path: '/home', icon: 'grid', label: 'Übersicht' },
        { path: '/uebungen', icon: 'collection', label: 'Übungen' },
        { path: '/training', icon: 'play-circle', label: 'Training' },
        { path: '/trainingsplaene', icon: 'list-task', label: 'Pläne' },
        { path: '/kalender', icon: 'calendar3', label: 'Kalender', requiresAuth: true },
        { path: '/verlauf', icon: 'graph-up', label: 'Verlauf' }
      ],
      adminLinks: adminLinks.map(([path, label]) => ({ path, label }))
    };
  },
  computed: {
    navigationLinks() { return this.links.filter(item => this.authenticated || !item.requiresAuth); },
    authenticated() {
      return this.$store.getters['security/isAuthenticated'];
    },
    administrator() {
      return this.authenticated && this.$store.getters['security/hasRole']('ROLE_ADMIN');
    }
  },
  watch: {
    '$route.path'() {
      this.$nextTick(() => document.getElementById('main-content')?.focus({ preventScroll: true }));
    }
  },
  methods: {
    async logout() {
      await this.$store.dispatch('security/logout');
      await this.$store.dispatch('security/clearUserData');
      if (this.$route.path !== '/home') await this.$router.push('/home');
    }
  }
};
</script>
