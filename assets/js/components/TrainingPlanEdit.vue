<template>
  <form
    class="tm-card tm-account-fields"
    @submit.prevent="save"
  >
    <h2>{{ recordId ? 'Gespeicherten Plan bearbeiten' : 'Gespeicherten Plan anlegen' }}</h2>
    <label>Planname
      <input
        v-model.trim="name"
        required
        maxlength="250"
      >
    </label>
    <label>Planvorlage
      <select
        v-model="layout"
        required
      >
        <option
          disabled
          value=""
        >Vorlage auswählen</option>
        <option
          v-for="entry in layouts"
          :key="iri(entry, 'training_plan_layouts')"
          :value="iri(entry, 'training_plan_layouts')"
        >
          {{ entry.name }}
        </option>
      </select>
    </label>
    <template v-if="!recordId">
      <label>Konto für diesen Plan
        <select
          v-model="owner"
          required
        >
          <option
            disabled
            value=""
          >Konto auswählen</option>
          <option
            v-for="user in users"
            :key="iri(user, 'users')"
            :value="iri(user, 'users')"
          >
            {{ user.firstName }} {{ user.lastName }}{{ user.email ? ' · ' + user.email : '' }}
          </option>
        </select>
      </label>
      <p
        v-if="loadingUsers"
        role="status"
      >
        Die Konten werden geladen …
      </p>
      <p
        v-if="userError"
        role="alert"
      >
        Die Konten konnten nicht geladen werden.
      </p>
      <button
        v-if="userError"
        class="tm-link"
        type="button"
        @click="loadUsers"
      >
        Konten erneut laden
      </button>
    </template>
    <label>Reihenfolge
      <input
        v-model.number="order"
        type="number"
        min="0"
        max="2147483647"
        required
      >
    </label>
    <label class="tm-check">
      <input
        v-model="active"
        type="checkbox"
      >
      Plan als aktiv markieren
    </label>
    <p
      v-if="notice"
      role="status"
    >
      Plan gespeichert.
    </p>
    <p
      v-if="failed"
      role="alert"
    >
      Der Plan konnte nicht gespeichert werden. Deine Eingaben sind noch im Formular.
    </p>
    <button
      class="tm-button tm-primary"
      type="submit"
      :disabled="!canSave"
    >
      {{ saving ? 'Wird gespeichert …' : 'Plan speichern' }}
    </button>
  </form>
</template>

<script>
import TrainingPlans from '../controllers/trainingPlans';

function iri(record, collection) {
  if (typeof record === 'string') return record;
  return record?.['@id'] ?? (record?.id != null ? '/api/' + collection + '/' + record.id : '');
}

export default {
  name: 'TrainingPlanEdit',
  props: {
    trainingPlan: { type: Object, required: true },
    layouts: { type: Array, required: true }
  },
  data() {
    const plan = this.trainingPlan;
    return {
      recordId: /^\d+$/.test(String(plan.id)) ? plan.id : null,
      name: plan.name,
      layout: iri(plan.trainingPlanLayout, 'training_plan_layouts'),
      owner: '',
      order: plan.order ?? 0,
      active: Boolean(plan.active),
      users: [],
      loadingUsers: false,
      userError: false,
      saving: false,
      failed: false,
      notice: false
    };
  },
  computed: {
    canSave() {
      return !this.saving && this.name && this.layout && (this.recordId || this.owner)
        && Number.isInteger(this.order) && this.order >= 0 && this.order <= 2147483647;
    }
  },
  created() {
    if (!this.recordId) this.loadUsers();
  },
  methods: {
    iri,
    async loadUsers() {
      this.loadingUsers = true;
      this.userError = false;
      try {
        const { data } = await TrainingPlans.users();
        this.users = data;
      } catch {
        this.userError = true;
      } finally {
        this.loadingUsers = false;
      }
    },
    async save() {
      if (!this.canSave) return;
      this.saving = true;
      this.failed = false;
      this.notice = false;
      try {
        const changes = { name: this.name, trainingPlanLayout: this.layout, active: this.active, order: this.order };
        const plan = await this.$store.dispatch(
          this.recordId ? 'trainingPlans/update' : 'trainingPlans/create',
          this.recordId ? { id: this.recordId, ...changes } : { ...changes, user: this.owner }
        );
        this.failed = !plan;
        this.notice = Boolean(plan);
        if (plan) this.recordId = plan.id;
      } finally {
        this.saving = false;
      }
    }
  }
};
</script>
