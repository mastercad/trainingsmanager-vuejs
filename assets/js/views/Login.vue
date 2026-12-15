<template>
  <div class="tm-account-form">
    <h1>Anmelden</h1>
    <p
      v-if="$route.query.reason === 'session'"
      role="status"
    >
      Deine Anmeldung ist abgelaufen. Melde dich erneut an, um zu deinem Training zurückzukehren.
    </p>
    <p
      v-if="$route.query.registered === '1'"
      role="status"
    >
      Dein Konto wurde erstellt. Melde dich mit deiner E-Mail-Adresse an.
    </p>
    <form
      class="tm-account-fields"
      @submit.prevent="performLogin"
    >
      <label>
        E-Mail
        <input
          v-model="login"
          type="text"
          inputmode="email"
          class="form-control"
          autocomplete="username"
        >
      </label>
      <label>
        Passwort
        <input
          v-model="password"
          :type="showPassword ? 'text' : 'password'"
          class="form-control"
          autocomplete="current-password"
        >
      </label>
      <button
        type="button"
        class="tm-link"
        :aria-label="showPassword ? 'Passwort verbergen' : 'Passwort anzeigen'"
        :aria-pressed="showPassword"
        @click="showPassword = !showPassword"
      >
        {{ showPassword ? 'Passwort verbergen' : 'Passwort anzeigen' }}
      </button>
      <button
        :disabled="!canSubmit"
        type="submit"
        class="tm-button tm-primary"
      >
        {{ isLoading ? 'Anmeldung läuft …' : 'Anmelden' }}
      </button>
    </form>
    <p
      v-if="!isLoading && hasError"
      class="tm-account-feedback"
      role="alert"
    >
      {{ loginError }}
    </p>
    <div class="tm-account-footer">
      <app-link
        class="tm-link"
        :to="{ path: '/passwort-vergessen', query: $route.query.redirect ? { redirect: $route.query.redirect } : {} }"
      >
        Passwort vergessen?
      </app-link>
      <app-link
        class="tm-link"
        :to="{ path: '/register', query: $route.query.redirect ? { redirect: $route.query.redirect } : {} }"
      >
        Konto erstellen
      </app-link>
    </div>
  </div>
</template>

<script>
export default {
  name: "LoginView",
  data() {
    return {
      login: "",
      password: "",
      showPassword: false
    };
  },
  computed: {
    isLoading() {
      return this.$store.getters["security/isLoading"];
    },
    hasError() {
      return this.$store.getters["security/hasError"];
    },
    canSubmit() {
      return Boolean(this.login && this.password && !this.isLoading);
    },
    loginError() {
      const status = this.$store.getters["security/error"]?.response?.status;
      if (status === 401) return 'Prüfe E-Mail-Adresse und Passwort.';
      if (status === 429) return 'Zu viele Anmeldeversuche. Bitte warte einen Moment.';
      return 'Die Anmeldung ist vorübergehend nicht verfügbar. Bitte versuche es erneut.';
    }
  },
  created() {
    let redirect = this.$route.query.redirect;

    if (true === this.$store.getters["security/isAuthenticated"]) {
      this.goAfterLogin(redirect);
    }
  },
  methods: {
    goAfterLogin(redirect) {
      const valid = typeof redirect === 'string' && /^\/(?![/\\])/.test(redirect);
      this.$router.push(valid ? redirect : '/home');
    },
    async performLogin() {
      if (!this.canSubmit) return;
      let payload = {login: this.$data.login, password: this.$data.password},
        redirect = this.$route.query.redirect;

      await this.$store.dispatch("security/login", payload);
      if (!this.$store.getters["security/hasError"]) {
        this.goAfterLogin(redirect);
      }
    }
  }
}
</script>
