<template>
  <div class="tm-plan-goal-editor">
    <form
      class="tm-create-fields"
      novalidate
      @submit.prevent="saveGoal"
    >
      <label>Was möchtest du beobachten?
        <select
          ref="template"
          v-model="choice"
          required
          @change="applyTemplate"
        >
          <option value="">Messziel auswählen</option>
          <option
            v-for="template in templates"
            :key="template.id"
            :value="template.id"
          >{{ template.name }}</option>
        </select>
      </label>
      <template v-if="selected">
        <label v-if="needsExercise && available.length">Übung für die Messung
          <select
            ref="exercise"
            v-model="exercise"
            required
          >
            <option value="">Übung auswählen</option>
            <option
              v-for="item in available"
              :key="item.id"
              :value="item.id"
            >{{ item.name }}</option>
          </select>
        </label>
        <div v-else-if="needsExercise">
          <p>Füge dem Plan zuerst eine Übung hinzu, an der du den Fortschritt messen möchtest.</p>
          <button
            type="button"
            class="tm-button tm-secondary"
            @click="$emit('exercises')"
          >
            Zu den Übungen
          </button>
        </div>
        <label v-if="selected.metric === 'bodyWeight'">Wie soll sich dein Gewicht entwickeln?
          <select v-model.number="weightDirection">
            <option :value="-1">Gewicht reduzieren</option>
            <option :value="1">Gewicht zulegen</option>
            <option :value="0">Gewicht beobachten</option>
          </select>
        </label>
        <label>Was bleibt bei jeder Messung gleich?
          <textarea
            ref="protocol"
            v-model.trim="protocol"
            rows="2"
            maxlength="240"
            required
          />
        </label>
        <label v-if="selected.metric === 'bodyWeight' && weightDirection">
          Gewichtsänderung, die du im Verlauf erkennen möchtest (kg, optional)
          <input
            v-model.number="weightTolerance"
            type="number"
            step="0.01"
            min="0.01"
            max="500"
          >
        </label>
        <label>Zielwert ({{ unit }}, optional)
          <input
            v-model.number="target"
            type="number"
            step="any"
            min="-1000000"
            max="1000000"
          >
        </label>
      </template>
      <div class="tm-item-actions">
        <button
          type="submit"
          class="tm-button tm-primary"
        >
          Messziel speichern
        </button>
        <button
          type="button"
          class="tm-button tm-secondary"
          @click="$emit('cancel')"
        >
          Abbrechen
        </button>
      </div>
    </form>
    <dialog
      ref="goalIssueDialog"
      class="tm-card tm-plan-dialog"
      aria-labelledby="goal-issue-heading"
      aria-describedby="goal-issue-detail"
      @close="focusIssue"
    >
      <h2 id="goal-issue-heading">
        {{ issue?.title }}
      </h2>
      <p id="goal-issue-detail">
        {{ issue?.detail }}
      </p>
      <button
        v-if="issue?.field === 'exercises'"
        type="button"
        class="tm-button tm-primary"
        @click="$emit('exercises')"
      >
        Zu den Übungen
      </button>
      <button
        v-else
        type="button"
        class="tm-button tm-primary"
        @click="$refs.goalIssueDialog.close()"
      >
        Zur fehlenden Angabe
      </button>
    </dialog>
    <details v-if="unassigned.length">
      <summary>Vorhandenes Messziel verbinden</summary>
      <form
        class="tm-create-fields"
        @submit.prevent="attach"
      >
        <label>Vorhandenes Messziel
          <select
            v-model="attachId"
            required
          >
            <option value="">Auswählen</option>
            <option
              v-for="goal in unassigned"
              :key="goal.id"
              :value="goal.id"
            >{{ goal.name }}</option>
          </select>
        </label>
        <button
          type="submit"
          class="tm-button tm-secondary"
          :disabled="!attachId"
        >
          Mit diesem Plan verbinden
        </button>
      </form>
    </details>
  </div>
</template>

<script>
import { exercisesInProgram } from '../shared/planProgress';
import { goalMetric } from '../shared/performanceAnalysis';
import { planGoalContext, referenceTemplates } from '../shared/referenceWorkflow';

export default {
  name: 'PlanGoalEditor',
  props: {
    goalLabel: { type: String, default: '' },
    plan: { type: Object, required: true },
    unassigned: { type: Array, required: true },
    profiles: { type: Object, required: true }
  },
  emits: ['save', 'attach', 'cancel', 'exercises'],
  data: () => ({ templates: referenceTemplates.filter(template => template.weightDirection === undefined), choice: '', exercise: '', protocol: '', target: null, attachId: '', weightDirection: 0, weightTolerance: null, issue: null }),
  computed: {
    selected() { return this.templates.find(template => template.id === this.choice); },
    needsExercise() { return this.selected && ['run', 'cycle', 'endurance', 'strength', 'skill', 'street'].includes(this.selected.discipline); },
    available() {
      const items = exercisesInProgram(this.plan);
      const cardio = ['run', 'cycle', 'endurance'].includes(this.selected?.discipline);
      return items.filter(item => {
        const measurement = this.profiles[item.id]?.measurement ?? item.measurement;
        return cardio ? measurement === 'cardio' : measurement !== 'cardio';
      });
    },
    unit() { return this.selected ? goalMetric(this.selected).unit : ''; },
    canSave() { return Boolean(this.selected && this.protocol && (!this.needsExercise || this.available.some(item => item.id === this.exercise))); }
  },
  mounted() {
    this.$refs.template.focus();
    if (['weight-loss', 'weight-gain'].includes(this.plan.prescriptionGoal)) {
      this.choice = 'weight';
      this.applyTemplate();
    }
  },
  methods: {
    focusIssue() { (this.$refs[this.issue?.field] ?? this.$refs.template)?.focus(); },
    applyTemplate() {
      this.protocol = this.selected?.protocol ?? '';
      this.target = null;
      this.weightTolerance = null;
      this.weightDirection = this.plan.prescriptionGoal === 'weight-loss' ? -1 : this.plan.prescriptionGoal === 'weight-gain' ? 1 : 0;
      this.exercise = this.available.length === 1 ? this.available[0].id : '';
    },
    saveGoal() {
      if (!this.canSave) {
        this.issue = !this.selected ? { field: 'template', title: 'Wähle eine Messung', detail: 'Wähle, welche Veränderung du beobachten möchtest.' }
          : this.needsExercise && !this.available.length ? { field: 'exercises', title: 'Für diese Messung fehlt eine passende Übung',
            detail: 'Füge dem Trainingsplan eine Übung hinzu, die sich mit dieser Vorlage beobachten lässt, oder wähle eine andere Messung.' }
            : this.needsExercise && !this.exercise ? { field: 'exercise', title: 'Wähle die Übung für deine Messung',
              detail: 'Wähle die Übung, die du auch bei späteren Messungen wieder durchführen willst.' }
              : { field: 'protocol', title: 'Beschreibe die Bedingungen für die Messung',
                detail: 'Halte fest, was bei späteren Messungen gleich bleiben soll.' };
        this.$nextTick(() => this.$refs.goalIssueDialog?.showModal());
        return;
      }
      const template = this.selected;
      const goalId = window.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);
      this.$emit('save', {
        ...template,
        ...planGoalContext({ ...this.plan, objective: this.goalLabel || this.plan.objective }),
        id: goalId,
        ...(template.metric === 'bodyWeight' ? {
          measurementSource: this.protocol === template.protocol ? 'profile' : 'reference',
          weightDirection: this.weightDirection,
          tolerance: this.weightDirection && typeof this.weightTolerance === 'number' ? this.weightTolerance : null,
          name: this.weightDirection === -1 ? 'Gewicht reduzieren' : this.weightDirection === 1 ? 'Gewicht zulegen' : template.name
        } : {}),
        protocol: this.protocol,
        exerciseIds: this.needsExercise ? [this.exercise] : [],
        target: typeof this.target === 'number' ? this.target : null,
        records: []
      });
    },
    attach() {
      const goal = this.unassigned.find(entry => entry.id === this.attachId);
      if (goal) this.$emit('attach', { ...goal, ...planGoalContext({ ...this.plan, objective: this.goalLabel || this.plan.objective }) });
    }
  }
};
</script>
