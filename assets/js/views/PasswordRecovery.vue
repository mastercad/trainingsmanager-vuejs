<template>
  <div class="tm-account-form">
    <h1>{{ reset ? 'Neues Passwort festlegen' : 'Passwort vergessen?' }}</h1>
    <p v-if="!reset && !done">
      Gib die E-Mail-Adresse deines Kontos ein. Wir senden dir einen Link, mit dem du ein neues Passwort festlegen kannst.
    </p>
    <p
      v-if="invalidLink"
      class="tm-account-feedback"
      role="alert"
    >
      Dieser Link ist ungültig oder abgelaufen.
    </p>
    <p
      v-if="error"
      class="tm-account-feedback"
      role="alert"
    >
      {{ error }}
    </p>
    <p
      v-if="done"
      role="status"
    >
      {{ reset ? 'Dein Passwort wurde geändert. Du kannst dich jetzt wieder anmelden.' : 'Wenn zu dieser Adresse ein Konto besteht, erhältst du einen Link zum Zurücksetzen.' }}
    </p>
    <form
      v-if="!done && !invalidLink"
      class="tm-account-fields"
      @submit.prevent="submit"
    >
      <label v-if="!reset">E-Mail<input
        v-model.trim="email"
        type="email"
        autocomplete="email"
        required
        class="form-control"
      ></label>
      <template v-else>
        <label>Neues Passwort
          <input
            v-model="password"
            type="password"
            autocomplete="new-password"
            minlength="12"
            required
            class="form-control"
            aria-label="Neues Passwort"
            aria-describedby="new-password-hint"
          >
          <span id="new-password-hint">Mindestens 12 Zeichen</span>
        </label>
        <label>Neues Passwort wiederholen<input
          v-model="confirmation"
          type="password"
          autocomplete="new-password"
          required
          class="form-control"
        ></label>
      </template>
      <button
        type="submit"
        class="tm-button tm-primary"
        :disabled="saving"
      >
        {{ saving ? 'Wird verarbeitet …' : reset ? 'Passwort speichern' : 'Link anfordern' }}
      </button>
    </form>
    <div class="tm-account-footer">
      <app-link
        v-if="invalidLink"
        class="tm-link"
        :to="{ path: '/passwort-vergessen', query: returnQuery }"
      >
        Neuen Link anfordern
      </app-link>
      <app-link
        class="tm-link"
        :to="{ path: '/login', query: returnQuery }"
      >
        Zur Anmeldung
      </app-link>
    </div>
  </div>
</template>

<script>
import Security from '../controllers/security';

export default {
  name: 'PasswordRecovery',
  props: { reset: Boolean },
  data() {
    const token = this.reset ? new URLSearchParams(this.$route.hash?.slice(1)).get('token') : null;
    return { token, email: '', password: '', confirmation: '', error: '', saving: false, done: false, invalidLink: this.reset && !token };
  },
  computed: {
    returnQuery() {
      const fragment = new URLSearchParams(this.$route.hash?.slice(1));
      const redirect = this.$route.query?.redirect || fragment.get('redirect');
      return typeof redirect === 'string' && redirect.startsWith('/') &&
        !redirect.startsWith('//') && !redirect.includes('\\') ? { redirect } : {};
    }
  },
  methods: {
    async submit() {
      if (this.saving || this.invalidLink) return;
      this.error = '';
      if (this.reset && this.password !== this.confirmation) {
        this.error = 'Die beiden Passwörter stimmen nicht überein.';
        return;
      }

      this.saving = true;
      try {
        if (this.reset) await Security.resetPassword(this.token, this.password);
        else await Security.requestPasswordReset(this.email, this.returnQuery.redirect);
        this.done = true;
        this.password = this.confirmation = '';
      } catch (error) {
        const response = error.response;
        this.invalidLink = Boolean(response?.data?.invalidLink);
        if (!this.invalidLink) {
          this.error = response?.status === 422 || response?.status === 429
            ? response.data.message || 'Bitte prüfe deine Eingaben.'
            : 'Deine Anfrage konnte gerade nicht verarbeitet werden. Bitte versuche es erneut.';
        }
      } finally {
        this.saving = false;
      }
    }
  }
};
</script>
