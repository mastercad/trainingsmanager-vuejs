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
    <p
      v-if="googleMessage"
      role="status"
    >
      {{ googleMessage }}
    </p>
    <p
      v-if="kaderblickMessage"
      role="status"
    >
      {{ kaderblickMessage }}
    </p>
    <div class="tm-account-sign-in-options">
      <div
        v-for="option in signInOptions"
        :key="option.name"
      >
        <component
          :is="option.available ? 'a' : 'button'"
          class="tm-button"
          :class="option.brand ? 'tm-kaderblick-sign-in' : 'tm-google-sign-in'"
          :href="option.available ? option.url : undefined"
          :disabled="option.available ? undefined : true"
          :type="option.available ? undefined : 'button'"
        >
          <template v-if="option.brand">
            Mit
            <span class="tm-kaderblick-brand">
              <img
                src="/images/kaderblick-shield.png"
                alt=""
                width="22"
                height="24"
              >
              <span class="tm-kaderblick-wordmark">
                <img
                  :src="option.brand"
                  alt="Kaderblick"
                  width="116"
                  height="28"
                >
              </span>
            </span>
            anmelden
          </template>
          <template v-else>
            <img
              class="tm-google-mark"
              src="/images/google-sign-in.svg"
              alt=""
              width="20"
              height="20"
            >
            Mit Google anmelden
          </template>
        </component>
      </div>
    </div>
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
      <div class="tm-account-field">
        <label for="login-password">Passwort</label>
        <div class="tm-password-field">
          <input
            id="login-password"
            v-model="password"
            :type="showPassword ? 'text' : 'password'"
            class="form-control"
            autocomplete="current-password"
          >
          <button
            type="button"
            class="tm-password-toggle"
            :aria-label="showPassword ? 'Passwort verbergen' : 'Passwort anzeigen'"
            @click="showPassword = !showPassword"
          >
            <svg
              aria-hidden="true"
              focusable="false"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
              <circle
                cx="12"
                cy="12"
                r="2.5"
              />
              <path
                v-if="showPassword"
                d="m3 3 18 18"
              />
            </svg>
          </button>
        </div>
      </div>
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
import SecurityAPI from "../controllers/security.js";

const googleMessages = {
  link_required: 'Melde dich zuerst mit deinem Trainingsmanager-Passwort an. Anschließend kannst du Google in deinem Profil verbinden.',
  cancelled: 'Die Anmeldung mit Google wurde abgebrochen.',
  failed: 'Die Anmeldung mit Google ist fehlgeschlagen. Versuche es erneut.',
  unavailable: 'Die Anmeldung mit Google ist derzeit nicht verfügbar.',
};
export default {
  name: "LoginView",
  data() {
    return {
      login: "",
      googleAvailable: null,
      kaderblickAvailable: null,
      kaderblickStatus: "",
      googleStatus: "",
      password: "",
      showPassword: false
    };
  },
  computed: {
    signInOptions() {
      return [
        { name: 'Google', available: this.googleAvailable, url: this.googleStart },
        { name: 'Kaderblick', available: this.kaderblickAvailable, url: this.kaderblickStart, brand: '/images/kaderblick-logo.png' },
      ];
    },
    kaderblickMessage() {
      const messages = {
        link_required: 'Melde dich zuerst im Trainingsmanager an. Anschließend kannst du Kaderblick in deinem Profil als Anmeldeweg verbinden.',
        cancelled: 'Die Anmeldung mit Kaderblick wurde abgebrochen.',
        failed: 'Die Anmeldung mit Kaderblick ist fehlgeschlagen. Versuche es erneut.',
        unavailable: 'Die Anmeldung mit Kaderblick ist derzeit nicht verfügbar.',
      };
      return messages[this.kaderblickStatus] || '';
    },
    kaderblickStart() {
      return '/api/auth/kaderblick/start?' + new URLSearchParams({ redirect: this.$route.query.redirect || '/home' });
    },
    googleMessage() {
      return googleMessages[this.googleStatus] || '';
    },
    googleStart() {
      return '/api/auth/google/start?' + new URLSearchParams({ redirect: this.$route.query.redirect || '/home' });
    },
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
  async mounted() {
    this.kaderblickStatus = this.$route.query.kaderblick || '';
    if (this.kaderblickStatus === 'complete') {
      try {
        const response = await this.$store.dispatch('security/finishGoogleLogin', 'kaderblick');
        this.goAfterLogin(response.redirect);
        return;
      } catch {
        this.kaderblickStatus = 'failed';
      }
    }

    void SecurityAPI.googleAvailability('kaderblick').then(({ data }) => {
      this.kaderblickAvailable = data.available === true;
    }).catch(() => { this.kaderblickAvailable = false; });

    this.googleStatus = this.$route.query.google || '';
    if (this.googleStatus === 'complete') {
      try {
        const response = await this.$store.dispatch('security/finishGoogleLogin');
        this.goAfterLogin(response.redirect);
        return;
      } catch {
        this.googleStatus = 'failed';
      }
    }

    try {
      this.googleAvailable = (await SecurityAPI.googleAvailability()).data.available === true;
    } catch {
      this.googleAvailable = false;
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
