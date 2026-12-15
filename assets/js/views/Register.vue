<template>
  <div class="tm-account-form">
    <h1>Konto erstellen</h1>
    <form
      class="tm-account-fields"
      novalidate
      @submit.prevent="register"
    >
      <div class="tm-account-field-pair">
        <label>
          Vorname
          <input
            v-model.trim="firstName"
            required
            maxlength="250"
            class="form-control"
            autocomplete="given-name"
            :aria-invalid="Boolean(errors.firstName)"
            :aria-describedby="errors.firstName ? 'register-first-name-error' : null"
          >
          <span
            v-if="errors.firstName"
            id="register-first-name-error"
            role="alert"
          >{{ errors.firstName }}</span>
        </label>
        <label>
          Nachname
          <input
            v-model.trim="lastName"
            required
            maxlength="250"
            class="form-control"
            autocomplete="family-name"
            :aria-invalid="Boolean(errors.lastName)"
            :aria-describedby="errors.lastName ? 'register-last-name-error' : null"
          >
          <span
            v-if="errors.lastName"
            id="register-last-name-error"
            role="alert"
          >{{ errors.lastName }}</span>
        </label>
      </div>
      <label>
        E-Mail
        <input
          ref="emailField"
          v-model.trim="email"
          type="email"
          required
          maxlength="250"
          class="form-control"
          autocomplete="email"
          :aria-invalid="Boolean(errors.email)"
          :aria-describedby="errors.email ? 'register-email-error' : null"
        >
        <span
          v-if="errors.email"
          id="register-email-error"
          role="alert"
        >{{ errors.email }}</span>
      </label>
      <label>
        Passwort
        <input
          v-model="password"
          type="password"
          required
          class="form-control"
          autocomplete="new-password"
          aria-label="Passwort"
          aria-describedby="register-password-hint"
        >
        <span id="register-password-hint">Mindestens 12 Zeichen. Eine kurze Passphrase mit mehreren Wörtern ist leichter zu merken.</span>
      </label>
      <label>
        Passwort wiederholen
        <input
          v-model="confirmation"
          type="password"
          required
          class="form-control"
          autocomplete="new-password"
          :aria-invalid="Boolean(errors.plainPassword)"
          :aria-describedby="errors.plainPassword ? 'register-password-error' : null"
        >
        <span
          v-if="errors.plainPassword"
          id="register-password-error"
          role="alert"
        >{{ errors.plainPassword }}</span>
      </label>
      <button
        :disabled="saving"
        type="submit"
        class="tm-button tm-primary"
      >
        {{ saving ? 'Konto wird erstellt …' : 'Konto erstellen' }}
      </button>
    </form>
    <p
      v-if="failure"
      class="tm-account-feedback"
      role="alert"
    >
      {{ failure }}
    </p>
    <div class="tm-account-footer">
      <app-link
        class="tm-link"
        :to="{ path: '/login', query: redirect ? { redirect } : {} }"
      >
        Zur Anmeldung
      </app-link>
    </div>
  </div>
</template>

<script>
import Security from '../controllers/security';

export default {
  name: 'RegisterView',
  data: () => ({ firstName: '', lastName: '', email: '', password: '', confirmation: '', errors: {}, failure: '', saving: false }),
  computed: {
    redirect() { return this.$route.query.redirect; }
  },
  created() {
    if (this.$store.getters['security/isAuthenticated']) this.$router.replace(this.redirect || '/home');
  },
  methods: {
    async register() {
      if (this.saving) return;
      this.failure = '';
      this.errors = {};
      if (!this.firstName) this.errors.firstName = 'Gib deinen Vornamen ein.';
      if (!this.lastName) this.errors.lastName = 'Gib deinen Nachnamen ein.';
      if (!this.$refs.emailField.validity.valid) this.errors.email = 'Gib eine gültige E-Mail-Adresse ein.';
      if (Array.from(this.password).length < 12) this.errors.plainPassword = 'Wähle ein Passwort mit mindestens 12 Zeichen.';
      else if (this.password !== this.confirmation) this.errors.plainPassword = 'Die beiden Passwörter stimmen nicht überein.';
      if (Object.keys(this.errors).length) return;

      this.saving = true;
      try {
        await Security.createAccount({
          firstName: this.firstName, lastName: this.lastName, email: this.email,
          plainPassword: { first: this.password, second: this.confirmation }
        });
        await this.$router.push({
          path: '/login',
          query: { registered: '1', ...(this.redirect ? { redirect: this.redirect } : {}) }
        });
      } catch (error) {
        const response = error.response;
        if (response?.status === 422 && response.data?.errors) this.errors = response.data.errors;
        else this.failure = response?.status === 429
          ? 'Zu viele Versuche. Bitte warte einen Moment.'
          : 'Das Konto konnte gerade nicht erstellt werden. Bitte versuche es erneut.';
      } finally {
        this.saving = false;
      }
    }
  }
};
</script>
