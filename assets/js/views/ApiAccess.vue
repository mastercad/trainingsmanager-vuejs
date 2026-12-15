<template>
  <section class="tm-account-form">
    <h1>API-Zugang</h1>
    <p>Erstelle ein Zugriffstoken für die API mit den Anmeldedaten deines Kontos.</p>
    <form
      class="tm-account-fields"
      @submit.prevent="generate"
    >
      <label>E-Mail <input
        v-model.trim="email"
        type="email"
        autocomplete="username"
        required
      ></label>
      <label>Passwort <input
        v-model="password"
        type="password"
        autocomplete="current-password"
        required
      ></label>
      <button
        class="tm-button tm-primary"
        type="submit"
        :disabled="busy || !email || !password"
      >
        Token erstellen
      </button>
    </form>
    <p
      v-if="error"
      role="alert"
    >
      {{ error }}
    </p>
    <template v-if="token">
      <p role="status">
        Das Token wurde erstellt.
      </p>
      <label>Zugriffstoken<textarea
        :value="token"
        readonly
        rows="4"
        spellcheck="false"
      /></label>
      <button
        type="button"
        class="tm-button tm-secondary"
        @click="copyToken"
      >
        Token kopieren
      </button>
      <p
        v-if="copied"
        role="status"
      >
        Token kopiert.
      </p>
    </template>
    <p><a href="/api">API-Dokumentation öffnen</a></p>
  </section>
</template>

<script>
import Security from '../controllers/security';

export default {
  name: 'ApiAccess',
  data: () => ({ email: '', password: '', busy: false, token: '', copied: false, error: '' }),
  methods: {
    async generate() {
      if (this.busy || !this.email || !this.password) return;
      this.busy = true;
      this.error = '';
      this.copied = false;
      this.token = '';
      try {
        const { data } = await Security.login(this.email, this.password);
        if (!data.token) throw new Error('Missing token');
        this.token = data.token;
        this.password = '';
      } catch {
        this.error = 'Das Token konnte nicht erstellt werden. Prüfe E-Mail-Adresse und Passwort.';
      } finally {
        this.busy = false;
      }
    },
    async copyToken() {
      try {
        await navigator.clipboard.writeText(this.token);
        this.copied = true;
      } catch {
        this.error = 'Kopieren war nicht möglich. Markiere und kopiere das Token im Textfeld.';
      }
    }
  }
};
</script>
