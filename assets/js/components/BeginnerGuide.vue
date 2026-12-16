<template>
  <div class="tm-workspace">
    <form
      class="tm-card tm-workspace"
      novalidate
      @submit.prevent="submitAnswers"
    >
      <fieldset class="tm-fields tm-guide-questions">
        <legend>Was passt zu dir?</legend>
        <label>Was möchtest du erreichen?
          <select
            ref="guideGoal"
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
      </fieldset>
      <fieldset
        v-if="answers.goal === 'custom'"
        class="tm-fields tm-guide-questions"
      >
        <legend>Dein eigenes Ziel</legend>
        <label>Was soll sich für dich ändern?
          <input
            ref="guideObjective"
            v-model.trim="answers.objective"
            maxlength="80"
            required
            placeholder="z. B. Wieder regelmäßig mit Freunden aktiv sein"
          >
        </label>
        <label>Womit möchtest du anfangen?
          <select
            ref="guideFocus"
            v-model="answers.focus"
            required
          >
            <option
              value=""
              disabled
            >Bewegungsform auswählen</option>
            <option value="self">Ich möchte meine Übungen selbst auswählen</option>
            <option
              v-for="option in goals.filter(goal => goal.focus && !goal.id.startsWith('weight'))"
              :key="option.id"
              :value="option.focus"
            >{{ option.label }}</option>
          </select>
        </label>
        <p>Wenn du noch keine Übung im Kopf hast, kannst du mit „Mich regelmäßig bewegen“ anfangen und später etwas anderes ausprobieren.</p>
      </fieldset>
      <p v-if="answers.goal === 'weight-loss'">
        Du bekommst einen Ausdauervorschlag. Mit einer getrennten Gewichtsmessung kannst du später sehen, ob sich dein Gewicht in die gewünschte Richtung entwickelt.
      </p>
      <p v-else-if="answers.goal === 'weight-gain'">
        Du bekommst einen Vorschlag für Kraftübungen zum Muskelaufbau. Dein Gewicht kannst du später getrennt davon beobachten.
      </p>
      <p v-else-if="answers.goal === 'weight'">
        Du kannst Bewegung einplanen und dein Gewicht beobachten, ohne eine Zielrichtung festzulegen.
      </p>
      <p>Wähle dein Ziel, um einen kurzen Trainingsvorschlag mit Übungen, Startwerten und Anleitung zu sehen.</p>
      <details>
        <summary>Ort, Zeit und Ausrüstung anpassen</summary>
        <fieldset class="tm-fields tm-guide-questions">
          <legend>Deine Trainingsbedingungen</legend>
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
            <select
              :value="suggestedMinutes"
              @change="answers.minutes = Number($event.target.value); timeChosen = true"
            >
              <option
                v-for="option in [5, 10, 15, 20, 30, 45, 60]"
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
      </details>
      <p v-if="answers.place === 'home' && !answers.equipment.length && answers.experience === 'first'">
        Einstieg zu Hause · bis zu {{ timeChosen ? answers.minutes : suggestedMinutes }} Minuten · ohne zusätzliche Geräte
      </p>
      <button
        class="tm-button tm-primary"
        type="submit"
      >
        {{ answers.goal === 'custom' && answers.focus === 'self' ? 'Ziel übernehmen und Übungen auswählen' : staleProposal ? 'Vorschlag aktualisieren' : 'Meine Einheit ansehen' }}
      </button>
    </form>
    <dialog
      ref="guideIssueDialog"
      class="tm-card tm-plan-dialog"
      aria-labelledby="guide-issue-heading"
      aria-describedby="guide-issue-detail"
      @close="focusGuideIssue"
    >
      <h2 id="guide-issue-heading">
        {{ guideIssue?.title }}
      </h2>
      <p id="guide-issue-detail">
        {{ guideIssue?.detail }}
      </p>
      <button
        type="button"
        class="tm-button tm-primary"
        @click="$refs.guideIssueDialog.close()"
      >
        Zur fehlenden Angabe
      </button>
    </dialog>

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
        Für diese Kombination aus Ziel, Trainingszeit und Ausrüstung gibt es gerade keinen passenden Vorschlag. Passe die Angaben an oder hole ausgelassene Übungen zurück.
      </p>
      <button
        v-if="!unit.items.length && nextAvailableTime"
        type="button"
        class="tm-button tm-secondary"
        @click="timeChosen = true; answers.minutes = nextAvailableTime; submitAnswers()"
      >
        Vorschlag für {{ nextAvailableTime }} Minuten anzeigen
      </button>
      <button
        v-if="Object.keys(guidance?.choices ?? {}).length"
        type="button"
        class="tm-link"
        @click="$emit('preview', { ...guidance, choices: {} })"
      >
        Ausgelassene und geänderte Übungen zurückholen
      </button>
      <template v-if="unit.items.length">
        <p>Für deinen ersten Durchgang zählt, dass du weißt, wie du die Bewegung ausführst. Öffne bei jeder neuen Übung kurz die Anleitung. Plane etwa {{ minutes }} {{ minutes === 1 ? 'Minute' : 'Minuten' }} ein.</p>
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
                <span v-if="exercise.trainingPurpose">{{ exercise.trainingPurpose }}</span>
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
            <p
              v-if="guidance?.choices?.[exercise.originalExercise] && exercise.id === exercise.originalExercise"
              role="status"
            >
              Die gewählte Alternative passt mit ihren Vorgaben gerade nicht in diesen Vorschlag. Die bisherige Übung bleibt ausgewählt.
            </p>
            <p
              v-else-if="exercise.id !== exercise.originalExercise"
              role="status"
            >
              Diese Übung ersetzt {{ catalogue.find(item => item.id === exercise.originalExercise)?.name }}.
            </p>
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
                Für diese Auswahl gibt es gerade keinen passenden Ersatz. Lass die Übung heute aus, wenn du den Aufbau oder die Bewegung nicht sicher nachmachen kannst.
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
import { beginnerSession, exerciseFitsGuide, availableForGuide, beginnerGoals, easierExercise, fitsReplacementReason } from '../shared/beginnerGuidance';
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
  data: () => ({ answers: { objective: '', focus: '', goal: '', place: 'home', experience: 'first', equipment: [], minutes: 10 }, goals: beginnerGoals, timeChosen: false, guideIssue: null, replacementReasons: {}, trainingDays: [], weekdays: ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'] }),
  computed: {
    relevantDevices() {
      if (this.answers.place === 'outdoors') return [];
      const perGoal = this.catalogue.filter(exercise => exerciseFitsGuide(exercise, this.answers));
      return this.devices.filter(device => perGoal.some(exercise => (exercise.requiredEquipment?.includes(device) || exercise.alternativeEquipment?.includes(device))));
    },
    suggestedMinutes() {
      if (!this.answers.goal || this.timeChosen || this.guidance) return this.answers.minutes;
      const settings = { ...this.answers, equipment: this.answers.equipment.filter(device => this.relevantDevices.includes(device)) };
      return [10, 15, 20, 30, 45, 60].find(minutes =>
        beginnerSession(this.catalogue, { ...settings, minutes }).items.length) ?? this.answers.minutes;
    },
    nextAvailableTime() {
      const current = this.guidance;
      if (!current) return null;
      if (Object.values(current.choices ?? {}).includes('skip')) return null;
      return [5, 10, 15, 20, 30, 45, 60].find(minutes => minutes > current.minutes &&
        beginnerSession(this.catalogue, { ...current, minutes }).items.length) ?? null;
    },
    staleProposal() {
      if (!this.unit || !this.guidance) return false;
      const fields = ['goal', 'place', 'experience', 'minutes'];
      return (this.answers.goal === 'custom' && (this.answers.objective !== this.guidance.objective || this.answers.focus !== this.guidance.focus))
        || fields.some(field => this.answers[field] !== (this.guidance[field] ?? (field === 'place' ? 'home' : undefined)))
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
        if (value) this.answers = { place: 'home', objective: '', focus: '', ...value, equipment: [...value.equipment] };
      }
    },
    unit(value) {
      if (value) this.$nextTick(() => this.$refs.preview?.focus());
    }
  },
  methods: {
    beginnerMeasure,
    setupText,
    focusGuideIssue() { this.$refs[this.guideIssue?.field]?.focus(); },
    submitAnswers() {
      const { goal } = this.answers;
      const custom = goal === 'custom';
      this.guideIssue = !goal ? { field: 'guideGoal', title: 'Wähle, was du erreichen möchtest',
        detail: 'Wenn du noch kein genaues Ziel hast, kannst du „Mich regelmäßig bewegen“ auswählen.' }
        : custom && !this.answers.objective ? { field: 'guideObjective', title: 'Dein eigenes Ziel fehlt',
          detail: 'Beschreibe kurz, was sich ändern soll. Zum Beispiel: Ich möchte wieder länger spazieren gehen können.' }
          : custom && !this.answers.focus ? { field: 'guideFocus', title: 'Wähle einen Einstieg',
            detail: 'Wähle etwas, womit du anfangen möchtest. „Mich regelmäßig bewegen“ ist ein Einstieg, wenn du noch keine Übung im Kopf hast.' } : null;
      if (this.guideIssue) {
        this.$nextTick(() => this.$refs.guideIssueDialog?.showModal());
        return;
      }
      const equipment = this.answers.equipment.filter(device => this.relevantDevices.includes(device));
      const { objective, focus, ...answers } = this.answers;
      const minutes = this.timeChosen ? answers.minutes : this.suggestedMinutes;
      this.$emit('preview', { ...answers, minutes, ...(answers.goal === 'custom' ? { objective, focus } : {}), equipment, choices: {} });
    },
    easier(exercise) {
      return easierExercise(exercise, this.catalogue, this.guidance.equipment, this.unit.items, this.guidance.place);
    },
    alternatives(exercise) {
      return this.catalogue.filter(candidate => exerciseFitsGuide(candidate, this.guidance) &&
        fitsReplacementReason(candidate, this.replacementReasons[exercise.originalExercise]) &&
        availableForGuide(candidate, this.guidance.equipment, this.guidance.place) &&
        !this.unit.items.some(item => item.id === candidate.id));
    }
  }
};
</script>
