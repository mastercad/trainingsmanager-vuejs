<template>
  <div class="tm-workspace">
    <form
      class="tm-card tm-workspace"
      @submit.prevent="submitAnswers"
    >
      <fieldset class="tm-fields tm-guide-questions">
        <legend>Was passt zu dir?</legend>
        <label>Was möchtest du erreichen?
          <select
            v-model="answers.goal"
            required
          >
            <option
              value=""
              disabled
            >Wähle ein Ziel</option>
            <option
              v-for="goal in goals"
              :key="goal.id"
              :value="goal.id"
            >{{ goal.label }}</option>
          </select>
        </label>
        <label>Wo möchtest du trainieren?
          <select v-model="answers.place">
            <option value="home">Zu Hause</option>
            <option value="outdoors">Draußen</option>
            <option value="gym">Im Studio</option>
          </select>
        </label>
        <label>Wie vertraut bist du mit Training?
          <select v-model="answers.experience">
            <option value="first">Ich fange gerade an</option>
            <option value="returning">Ich steige nach einer Pause wieder ein</option>
          </select>
        </label>
        <label>Wie viel Zeit hast du heute?
          <select v-model.number="answers.minutes">
            <option
              v-for="option in [5, 10, 15]"
              :key="option"
              :value="option"
            >{{ option }} Minuten</option>
          </select>
        </label>
      </fieldset>
      <fieldset
        v-if="relevantDevices.length"
        class="tm-fields tm-guide-equipment"
      >
        <legend>Welche Geräte stehen dir zur Verfügung?</legend>
        <p>Für eine Einheit ohne zusätzliche Ausrüstung kannst du direkt weitermachen.</p>
        <label
          v-for="device in relevantDevices"
          :key="device"
          class="tm-check"
        >
          <input
            v-model="answers.equipment"
            type="checkbox"
            :value="device"
          > {{ device }}
        </label>
      </fieldset>
      <button
        class="tm-button tm-primary"
        type="submit"
      >
        {{ staleProposal ? 'Vorschlag aktualisieren' : 'Meine Einheit ansehen' }}
      </button>
    </form>

    <p
      v-if="staleProposal"
      role="status"
    >
      Deine Angaben haben sich geändert. Aktualisiere den Vorschlag, bevor du startest.
    </p>
    <section
      v-if="unit && !staleProposal"
      ref="preview"
      tabindex="-1"
      class="tm-card"
      aria-label="Dein Trainingsvorschlag"
    >
      <h2>{{ unit.name }}</h2>
      <p
        v-if="!unit.items.length"
        role="status"
      >
        In dieser Auswahl ist gerade keine Übung enthalten. Du kannst ausgelassene Übungen zurückholen oder deine Angaben ändern.
      </p>
      <button
        v-if="Object.keys(guidance?.choices ?? {}).length"
        type="button"
        class="tm-link"
        @click="$emit('preview', { ...guidance, choices: {} })"
      >
        Ausgelassene und geänderte Übungen zurückholen
      </button>
      <template v-if="unit.items.length">
        <p>Du machst jede Übung einmal durch und bekommst vor der Bewegung eine Anleitung. Plane etwa {{ minutes }} {{ minutes === 1 ? 'Minute' : 'Minuten' }} ein.</p>
        <p v-if="guidance && minutes < guidance.minutes">
          Deine Zeitangabe ist die Obergrenze. Der Vorschlag bleibt bei den Übungen, die zu deinem Ziel und deiner Ausrüstung passen.
        </p>
        <p v-if="practice === 'practice'">
          Öffne zuerst die Anleitung für die Übung, bei der du zuletzt unsicher warst.
        </p>
        <p v-if="practice === 'shorter'">
          Für diese Einheit sind weniger Wiederholungen oder kürzere Durchgänge eingeplant.
        </p>
        <p v-if="practice === 'build'">
          Du bist mit zwei gleich geplanten Einheiten gut zurechtgekommen. Wenn sich die Bewegung weiterhin gut anfühlt, kannst du bei einer Übung etwas mehr ausprobieren.
        </p>
        <button
          v-if="practice === 'build' && growthExercise"
          type="button"
          class="tm-button tm-secondary"
          :aria-pressed="increased"
          @click="$emit('increase', increased ? null : growthExercise.id)"
        >
          {{ increased ? 'Bei den bisherigen Vorgaben bleiben' : growthExercise.name + (growthExercise.reps == null ? ' etwas länger ausprobieren' : ' mit einer Wiederholung mehr ausprobieren') }}
        </button>
        <p v-if="practice === 'repeat'">
          Wiederhole die Einheit mit denselben Vorgaben, damit du die Bewegungen weiter kennenlernst.
        </p>
        <ol class="tm-unit-preview">
          <li
            v-for="exercise in unit.items"
            :key="exercise.id"
          >
            <div class="tm-guide-exercise">
              <img
                v-if="exercise.picture"
                :src="exercise.picture"
                alt=""
                loading="lazy"
              >
              <div>
                <strong>{{ exercise.name }}</strong>
                <span v-if="exercise.description">{{ exercise.description }}</span>
                <span v-if="exercise.requiredEquipment?.length">Du brauchst {{ exercise.requiredEquipment.join(', ') }}</span>
                <span v-if="exercise.alternativeEquipment?.length">{{ exercise.alternativeEquipment.join(' oder ') }}</span>
                <span v-if="setupText(exercise)">{{ setupText(exercise) }}</span>
                <span>{{ beginnerMeasure(exercise) }}</span>
              </div>
            </div>
            <details>
              <summary>So geht die Übung</summary>
              <exercise-steps
                v-if="exercise.steps?.length"
                :steps="exercise.steps"
                :exercise-name="exercise.name"
              />
              <p v-else>
                {{ exercise.description }}
              </p>
              <p v-if="exercise.specialFeatures">
                {{ exercise.specialFeatures }}
              </p>
            </details>
            <details class="tm-guide-adjustment">
              <summary>Andere Übung oder heute auslassen</summary>
              <button
                v-if="easier(exercise)"
                type="button"
                class="tm-link"
                @click="$emit('choice', exercise.originalExercise, easier(exercise).id)"
              >
                Leichtere Variante wählen · {{ easier(exercise).name }}
              </button>
              <label>Was möchtest du ändern?
                <select v-model="replacementReasons[exercise.originalExercise]">
                  <option value="">Eine andere Übung auswählen</option>
                  <option value="difficulty">Die Übung ist mir zu schwer</option>
                  <option value="equipment">Mir fehlt die Ausrüstung</option>
                  <option value="no-floor">Ich möchte im Stehen oder Sitzen bleiben</option>
                </select>
              </label>
              <p v-if="replacementReasons[exercise.originalExercise] && !alternatives(exercise).length && !(replacementReasons[exercise.originalExercise] === 'difficulty' && easier(exercise))">
                Für diese Auswahl gibt es gerade keinen passenden Ersatz. Du kannst die Übung heute auslassen.
              </p>
              <label v-if="alternatives(exercise).length">Andere passende Übung
                <select @change="$emit('choice', exercise.originalExercise, $event.target.value)">
                  <option value="">Eine Übung auswählen</option>
                  <option
                    v-for="candidate in alternatives(exercise)"
                    :key="candidate.id"
                    :value="candidate.id"
                  >{{ candidate.name }}</option>
                </select>
              </label>
              <button
                type="button"
                class="tm-link"
                @click="$emit('choice', exercise.originalExercise, 'skip')"
              >
                Heute auslassen
              </button>
            </details>
          </li>
        </ol>
        <app-link
          v-if="running"
          class="tm-button tm-primary"
          to="/training"
        >
          Laufendes Training fortsetzen
        </app-link>
        <button
          v-else
          class="tm-button tm-primary"
          type="button"
          @click="$emit('start', unit)"
        >
          {{ authenticated ? 'Begleitetes Training starten' : 'Vorschlag ohne Konto starten' }}
        </button>
        <details
          v-if="authenticated"
          class="tm-guide-scheduling"
        >
          <summary>{{ scheduledPlan ? 'Trainingstage im Wochenplan ändern' : 'Diese Einheit für meine Woche einplanen' }}</summary>
          <p v-if="scheduledPlan">
            Du bearbeitest „{{ scheduledPlan.name }}“. Deine bisherigen Übungsvorgaben bleiben beim Ändern der Tage erhalten.
          </p>
          <p v-else-if="hasActivePlan">
            Dein bisheriger Plan bleibt aktiv. Den neuen Plan kannst du anschließend in der Planansicht aktivieren.
          </p>
          <p>Wähle die Tage, an denen die Einheit in deiner Übersicht auftauchen soll.</p>
          <fieldset class="tm-fields">
            <legend>Trainingstage</legend>
            <label
              v-for="(day, index) in weekdays"
              :key="day"
              class="tm-check"
            >
              <input
                v-model="trainingDays"
                type="checkbox"
                :value="(index + 1) % 7"
              > {{ day }}
            </label>
          </fieldset>
          <button
            type="button"
            class="tm-button tm-secondary"
            :disabled="!trainingDays.length"
            @click="$emit('schedule', unit, trainingDays)"
          >
            {{ scheduledPlan ? 'Trainingstage speichern' : 'Als Wochenplan speichern' }}
          </button>
        </details>
        <details
          v-if="scheduledPlan"
          class="tm-guide-scheduling"
        >
          <summary>Als neuen Plan speichern</summary>
          <p>Der bisher aktive Wochenplan bleibt aktiv. Den neuen Plan kannst du anschließend in der Planansicht aktivieren.</p>
          <button
            type="button"
            class="tm-button tm-secondary"
            :disabled="!trainingDays.length"
            @click="$emit('schedule', unit, trainingDays, true)"
          >
            Weiteren Plan anlegen
          </button>
        </details>
        <details
          v-if="scheduledPlan"
          class="tm-guide-scheduling"
        >
          <summary>Vorschlag in meinem Wochenplan übernehmen</summary>
          <p>Die Übungen und Vorgaben im Wochenplan werden durch den angezeigten Vorschlag ersetzt. Deine Trainingstage bleiben erhalten.</p>
          <button
            type="button"
            class="tm-button tm-secondary"
            @click="$emit('apply', unit)"
          >
            Übungen und Vorgaben übernehmen
          </button>
        </details>
        <app-link
          v-if="!authenticated"
          class="tm-link"
          :to="{ path: '/login', query: { redirect: signInTarget } }"
        >
          Anmelden und weitermachen
        </app-link>
      </template>
    </section>
  </div>
</template>

<script>
import ExerciseSteps from './ExerciseSteps.vue';
import { availableForGuide, beginnerGoals, easierExercise, fitsReplacementReason } from '../shared/beginnerGuidance';
import { beginnerMeasure, setupText } from '../shared/exercisePresentation';
import { estimateWorkoutMinutes } from '../shared/workoutSets';

export default {
  name: 'BeginnerGuide',
  components: { ExerciseSteps },
  props: {
    guidance: { type: Object, default: null },
    unit: { type: Object, default: null },
    devices: { type: Array, required: true },
    catalogue: { type: Array, default: () => [] },
    authenticated: Boolean,
    running: Boolean,
    hasActivePlan: Boolean,
    scheduledPlan: { type: Object, default: null },
    practice: { type: String, default: '' },
    signInTarget: { type: String, default: '/einstieg' },
    increased: Boolean
  },
  emits: ['preview', 'start', 'increase', 'schedule', 'apply', 'choice'],
  data: () => ({ answers: { goal: '', place: 'home', experience: 'first', equipment: [], minutes: 10 }, goals: beginnerGoals, replacementReasons: {}, trainingDays: [], weekdays: ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'] }),
  computed: {
    relevantDevices() {
      if (this.answers.place === 'outdoors') return [];
      const perGoal = this.catalogue.filter(exercise => exercise.beginnerGoal === this.answers.goal);
      return this.devices.filter(device => perGoal.some(exercise => (exercise.requiredEquipment?.includes(device) || exercise.alternativeEquipment?.includes(device))));
    },
    staleProposal() {
      if (!this.unit || !this.guidance) return false;
      const fields = ['goal', 'place', 'experience', 'minutes'];
      return fields.some(field => this.answers[field] !== (this.guidance[field] ?? (field === 'place' ? 'home' : undefined)))
        || JSON.stringify(this.answers.equipment.filter(device => this.relevantDevices.includes(device)).sort())
        !== JSON.stringify([...this.guidance.equipment].sort());
    },
    minutes() { return this.unit ? estimateWorkoutMinutes(this.unit) : 0; },
    growthExercise() { return this.unit?.items[0]; }
  },
  watch: {
    scheduledPlan: {
      immediate: true,
      handler(program) {
        this.trainingDays = [...(program?.units[0]?.days ?? [])];
      }
    },
    guidance: {
      immediate: true,
      handler(value) {
        if (value) this.answers = { place: 'home', ...value, equipment: [...value.equipment] };
      }
    },
    unit(value) {
      if (value) this.$nextTick(() => this.$refs.preview?.focus());
    }
  },
  methods: {
    beginnerMeasure,
    setupText,
    submitAnswers() {
      const equipment = this.answers.equipment.filter(device => this.relevantDevices.includes(device));
      this.$emit('preview', { ...this.answers, equipment, choices: {} });
    },
    easier(exercise) {
      return easierExercise(exercise, this.catalogue, this.guidance.equipment, this.unit.items, this.guidance.place);
    },
    alternatives(exercise) {
      return this.catalogue.filter(candidate => candidate.beginnerGoal === exercise.beginnerGoal &&
        fitsReplacementReason(candidate, this.replacementReasons[exercise.originalExercise]) &&
        availableForGuide(candidate, this.guidance.equipment, this.guidance.place) &&
        !this.unit.items.some(item => item.id === candidate.id));
    }
  }
};
</script>
