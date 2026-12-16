<template>
  <div :class="approve ? 'tm-card' : 'tm-workspace'">
    <template v-if="approve">
      <h1>Kaderblick verbinden</h1>
      <p>Kaderblick erhält lesenden Zugriff auf deine aufgezeichneten Trainingsbelastungen und Messwerte. Deine Trainer erhalten erst Einblick, wenn du das in Kaderblick freigibst.</p>
      <button
        type="button"
        class="tm-button tm-primary"
        :disabled="busy || !validRequest"
        @click="authorize"
      >
        Zugriff erlauben
      </button>
      <RouterLink
        class="tm-button"
        to="/profil"
      >
        Abbrechen
      </RouterLink>
      <p
        v-if="!validRequest"
        role="alert"
      >
        Diese Verbindungsanfrage ist ungültig. Starte die Verbindung erneut in Kaderblick.
      </p>
    </template>
    <template v-else>
      <h1>Mein Profil</h1>
      <training-profile-details />
      <section
        class="tm-card"
        aria-label="Anmeldung und App-Zugriffe"
      >
        <p
          v-if="googleMessage"
          role="status"
        >
          {{ googleMessage }}
        </p>
        <button
          v-if="googleAvailable"
          type="button"
          class="tm-button"
          :disabled="busy"
          @click="linkGoogle"
        >
          Google-Konto verbinden
        </button>
        <p
          v-if="kaderblickMessage"
          role="status"
        >
          {{ kaderblickMessage }}
        </p>
        <button
          v-if="kaderblickAvailable"
          type="button"
          class="tm-button"
          :disabled="busy"
          @click="linkKaderblick"
        >
          Kaderblick-Konto zur Anmeldung verbinden
        </button>
        <h2>App-Zugriffe</h2>
        <p>Hier verwaltest du den lesenden Zugriff von Apps auf deine Trainingseinträge. Du kannst einen Zugriff einzeln widerrufen.</p>
        <ul v-if="tokens.length">
          <li
            v-for="entry in tokens"
            :key="entry.id"
          >
            <strong>{{ entry.label }}</strong>
            <span v-if="entry.application === 'kaderblick'"> · Kaderblick-Verbindung</span>
            <p>Erstellt {{ date(entry.createdAt) }} · {{ entry.lastUsedAt === null ? 'Noch nicht verwendet' : 'Zuletzt verwendet ' + date(entry.lastUsedAt) }}</p>
            <button
              type="button"
              class="tm-button"
              :disabled="busy"
              @click="revoke(entry.id)"
            >
              Zugriff widerrufen
            </button>
          </li>
        </ul>
        <p v-else-if="loaded">
          Keine aktiven App-Zugriffe.
        </p>
        <button
          v-if="!loaded && error"
          type="button"
          class="tm-button"
          @click="load"
        >
          Erneut laden
        </button>
        <details>
          <summary>API-Token manuell erstellen</summary>
          <form @submit.prevent="issue">
            <label>Name für die App
              <input
                v-model.trim="label"
                required
                maxlength="80"
              >
            </label>
            <button
              type="submit"
              class="tm-button tm-primary"
              :disabled="busy || !label"
            >
              API-Token erstellen
            </button>
          </form>
          <div v-if="token">
            <label>Neuer API-Token
              <input
                :value="token"
                readonly
                autocomplete="off"
              >
            </label>
            <button
              type="button"
              class="tm-button"
              @click="copy"
            >
              API-Token kopieren
            </button>
            <span
              v-if="copied"
              role="status"
            >Kopiert</span>
            <p>Der Schlüssel wird einmal angezeigt. Name und letzte Verwendung bleiben in der Liste.</p>
          </div>
        </details>
      </section>
    </template>
    <p
      v-if="busy"
      role="status"
    >
      Die Verbindungsdaten werden verarbeitet.
    </p>
    <p
      v-if="error"
      role="alert"
    >
      Die Aktion konnte nicht abgeschlossen werden.
    </p>
  </div>
</template>

<script>
import axios from 'axios';
import TrainingProfileDetails from '../components/TrainingProfileDetails.vue';

const endpoint = '/api/account/kaderblick-token';
const dateFormat = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
const validPart = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);

export default {
  name: "AccountProfile",
  components: { TrainingProfileDetails },
  props: { approve: { type: Boolean, default: false } },
  data: () => ({ googleAvailable: false, kaderblickAvailable: false, tokens: [], loaded: false, busy: false, error: false, token: '', copied: false, label: '' }),
  computed: {
    kaderblickMessage() {
      const messages = {
        linked: 'Dein Kaderblick-Konto ist verbunden. Du kannst dich jetzt damit anmelden.',
        conflict: 'Dieses Kaderblick-Konto konnte nicht verbunden werden. Es besteht bereits eine andere Verbindung.',
        cancelled: 'Die Verbindung mit Kaderblick wurde abgebrochen.',
        failed: 'Die Verbindung mit Kaderblick ist fehlgeschlagen. Versuche es erneut.',
      };
      return messages[this.$route.query.kaderblick] || '';
    },
    googleMessage() {
      const messages = {
        linked: 'Dein Google-Konto ist verbunden. Du kannst dich jetzt mit Google anmelden.',
        conflict: 'Dieses Google-Konto konnte nicht verbunden werden. Es besteht bereits eine andere Verbindung.',
        cancelled: 'Die Verbindung mit Google wurde abgebrochen.',
        failed: 'Die Verbindung mit Google ist fehlgeschlagen. Versuche es erneut.',
      };
      return messages[this.$route.query.google] || '';
    },
    validRequest() { return validPart(this.$route.query.challenge) && validPart(this.$route.query.state) && typeof this.$route.query.origin === 'string'; },
  },
  mounted() {
    if (this.approve) return;
    this.load();
    axios.get('/api/auth/kaderblick/availability').then(({ data }) => {
      this.kaderblickAvailable = data.available === true;
    }).catch(() => undefined);
    axios.get('/api/auth/google/availability').then(({ data }) => {
      this.googleAvailable = data.available === true;
    }).catch(() => undefined);
  },
  methods: {
    linkKaderblick() {
      return this.execute(async () => {
        const { data } = await axios.post('/api/auth/kaderblick/link');
        window.location.assign(data.url);
      });
    },
    linkGoogle() {
      return this.execute(async () => {
        const { data } = await axios.post('/api/auth/google/link');
        window.location.assign(data.url);
      });
    },
    date(seconds) { return dateFormat.format(seconds * 1000); },
    async execute(action) {
      this.busy = true;
      this.error = false;
      try {
        await action();
      } catch {
        this.error = true;
      } finally {
        this.busy = false;
      }
    },
    async refresh() {
      this.tokens = (await axios.get(endpoint)).data.tokens;
      this.loaded = true;
    },
    load() { return this.execute(() => this.refresh()); },
    issue() {
      return this.execute(async () => {
        this.copied = false;
        this.token = (await axios.post(endpoint, { label: this.label })).data.token;
        this.label = '';
        await this.refresh();
      });
    },
    revoke(id) {
      return this.execute(async () => {
        await axios.delete(endpoint + '/' + id);
        this.token = '';
        await this.refresh();
      });
    },
    copy() {
      return this.execute(async () => {
        await navigator.clipboard.writeText(this.token);
        this.copied = true;
      });
    },
    authorize() {
      if (!this.validRequest) return;
      return this.execute(async () => {
        const { challenge, state, origin } = this.$route.query;
        const { data } = await axios.post('/api/account/kaderblick-authorize', { challenge, state, origin });
        window.location.assign(data.redirectUrl);
      });
    },
  },
};
</script>
