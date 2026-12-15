<template>
  <div class="tm-plan-layout">
    <section class="tm-card tm-plan-list">
      <h2>Meine Pläne</h2>
      <button
        type="button"
        class="tm-button tm-primary"
        @click="begin"
      >
        <b-icon
          aria-hidden="true"
          icon="plus-lg"
        /> Plan anlegen
      </button>
      <p v-if="!programs.length">
        Du hast noch keine Trainingspläne.
      </p>
      <button
        v-for="program in programs"
        :key="program.id"
        type="button"
        class="tm-plan-choice"
        :aria-pressed="selectedId === program.id"
        @click="open(program)"
      >
        <strong>{{ program.name }}</strong>
        <small>{{ typeLabel(program.type) }}<span v-if="activeId === program.id"> · Aktiver Plan</span></small>
      </button>
      <app-link
        v-if="authenticated"
        class="tm-link"
        to="/training-plans/index"
      >
        Trainingspläne verwalten
      </app-link>
    </section>

    <section
      v-if="creating"
      class="tm-card tm-plan-editor"
    >
      <h2>Neuen Trainingsplan anlegen</h2>
      <form
        class="tm-create-plan"
        @submit.prevent="create"
      >
        <label>Planname<input
          v-model.trim="name"
          maxlength="80"
          placeholder="z. B. Training zu Hause"
          required
        ></label>
        <fieldset>
          <legend>Wie möchtest du trainieren?</legend>
          <label
            v-for="choice in types"
            :key="choice.type"
            class="tm-plan-type"
          >
            <input
              v-model="type"
              type="radio"
              name="plan-type"
              :value="choice.type"
            >
            <span><strong>{{ choice.description }}</strong><small>{{ choice.label }}</small></span>
          </label>
        </fieldset>
        <label v-if="type === 'split'">Split-Vorlage
          <select
            v-model="splitTemplate"
            aria-label="Split-Vorlage"
          >
            <option
              v-for="template in splitTemplates"
              :key="template.id"
              :value="template.id"
            >{{ template.label }}</option>
          </select>
        </label>
        <details @toggle="guided = $event.target.open">
          <summary>Vorschlag nach Ziel und Zeit</summary>
          <div class="tm-fields">
            <label>Trainingsziel<select
              v-model="goal"
              aria-label="Trainingsziel"
            ><option>Ganzkörper</option><option>Oberkörper</option><option>Unterkörper</option><option>Rumpf</option></select></label>
            <label>Zeit pro Einheit<select
              v-model.number="minutes"
              aria-label="Zeit pro Einheit"
            ><option :value="10">Etwa 10 Minuten</option><option :value="20">Etwa 20 Minuten</option><option :value="30">Etwa 30 Minuten</option></select></label>
            <exercise-filter
              label="Ausrüstung für den Vorschlag"
              placeholder="Gerät hinzufügen"
              value=""
              :options="availableEquipment"
              @select="selectEquipment"
            />
          </div>
          <div
            class="tm-active-filters"
            aria-label="Verfügbare Ausrüstung"
          >
            <span v-if="!equipment.length">Ohne zusätzliche Ausrüstung</span>
            <button
              v-for="device in equipment"
              :key="device"
              type="button"
              class="tm-chip"
              :aria-label="device + ' entfernen'"
              @click="equipment = equipment.filter(value => value !== device)"
            >
              {{ device }} <b-icon
                icon="x"
                aria-hidden="true"
              />
            </button>
          </div>
          <div
            v-if="guided"
            class="tm-guided-preview"
          >
            <h3>Vorschau</h3>
            <section
              v-for="(proposal, unitIndex) in proposals"
              :key="proposal.name"
            >
              <h4>{{ proposal.name }}</h4>
              <p
                v-if="!proposal.items.length"
                role="status"
              >
                Für dieses Ziel und die gewählte Ausrüstung gibt es keinen passenden Vorschlag.
              </p>
              <template v-else>
                <p>Ca. {{ proposal.minutes }} Minuten einschließlich geplanter Pausen und Übungswechsel · {{ proposal.goal }}</p>
                <ul>
                  <li
                    v-for="(exercise, index) in proposal.items"
                    :key="exercise.id"
                  >
                    <strong>{{ exercise.name }}</strong> · {{ exercise.equipment }}
                    <span v-if="exercise.area && exercise.area !== 'Allgemein'">{{ exercise.area }}</span>
                    <label v-if="proposalAlternatives(proposal, index).length">Übung austauschen
                      <select
                        :value="exercise.id"
                        @change="changeProposal(unitIndex, index, $event.target.value)"
                      >
                        <option :value="exercise.id">{{ exercise.name }}</option>
                        <option
                          v-for="alternative in proposalAlternatives(proposal, index)"
                          :key="alternative.id"
                          :value="alternative.id"
                        >{{ alternative.name }}</option>
                      </select>
                    </label>
                  </li>
                </ul>
              </template>
            </section>
          </div>
        </details>
        <button
          class="tm-button tm-primary"
          type="submit"
          :disabled="guided && proposals.some(proposal => !proposal.items.length)"
        >
          Plan erstellen
        </button>
      </form>
    </section>

    <div
      v-else-if="selected"
      class="tm-plan-editor"
    >
      <section class="tm-card tm-plan-title">
        <div>
          <p class="tm-date">
            {{ typeLabel(selected.type) }}
          </p><h2>{{ selected.name }}</h2>
        </div>
        <span
          v-if="activeId === selected.id && readyProgram"
          class="tm-chip"
        >Aktiver Plan</span>
        <template v-else>
          <span
            v-if="!readyProgram"
            class="tm-chip"
          >Entwurf</span>
          <button
            v-if="!readyProgram"
            type="button"
            class="tm-button tm-primary"
            disabled
          >
            Plan aktivieren
          </button>
        </template>
        <div>
          <p v-if="selected.objective">
            <strong>Wofür du trainierst</strong> · {{ selected.objective }}
          </p>
          <details>
            <summary>{{ selected.objective ? 'Planziel ändern' : 'Planziel festhalten' }}</summary>
            <label>Was möchtest du mit diesem Plan erreichen?
              <input
                :value="selected.objective ?? ''"
                maxlength="120"
                @change="selected.objective = $event.target.value.trim()"
              >
            </label>
            <p>Dieses Ziel begleitet die Einheiten und den Verlauf dieses Plans.</p>
          </details>
          <app-link
            class="tm-link"
            :to="{ path: '/verlauf', query: { plan: selected.id } }"
          >
            Verlauf und Messungen zu diesem Plan
          </app-link>
        </div>
        <details>
          <summary>Plan bearbeiten</summary>
          <label>Planname<input
            :value="selected.name"
            maxlength="80"
            @change="restoreName(selected, $event)"
          ></label>
          <details>
            <summary>Plan löschen</summary>
            <p>Der Plan und seine geplanten Einheiten werden gelöscht. Abgeschlossene Trainings bleiben im Verlauf.</p>
            <button
              type="button"
              class="tm-button tm-secondary"
              @click="removePlan"
            >
              Plan löschen
            </button>
          </details>
        </details>
      </section>

      <section
        v-if="!selected.block && (activeId !== selected.id || !readyProgram)"
        class="tm-card tm-plan-setup"
        aria-label="Plan einrichten"
      >
        <h2>Plan einrichten</h2>
        <ol>
          <li :aria-current="setupAction.key === 'exercises' ? 'step' : null">
            Übungen
          </li>
          <li :aria-current="setupAction.key === 'days' ? 'step' : null">
            Trainingstage
          </li>
          <li :aria-current="setupAction.key === 'review' ? 'step' : null">
            Plan prüfen
          </li>
        </ol>
        <p>{{ setupAction.description }}</p>
        <button
          type="button"
          class="tm-button tm-secondary"
          @click="focusSetupAction"
        >
          {{ setupAction.label }}
        </button>
      </section>

      <section
        v-if="!selected.block && (reviewOpen || (readyProgram && activeId !== selected.id))"
        ref="weeklyReviewSection"
        tabindex="-1"
        class="tm-card tm-week-review"
        aria-label="Woche prüfen"
      >
        <h2>Woche prüfen</h2>
        <ol>
          <li
            v-for="day in reviewDays"
            :key="day.day"
          >
            <h3>{{ day.label }}</h3>
            <p v-if="!day.units.length">
              Keine Einheit geplant
            </p>
            <template v-else>
              <p>Ca. {{ day.minutes }} Min.<span v-if="day.overlap"> · Mehrere Einheiten am selben Tag</span></p>
              <ul>
                <li
                  v-for="unit in day.units"
                  :key="unit.id"
                >
                  <button
                    type="button"
                    class="tm-link"
                    @click="focusUnit(unit.id)"
                  >
                    {{ unit.name }} öffnen
                  </button>
                  <span>{{ unit.items.map(item => item.name).join(' · ') || 'Noch keine Übungen' }}</span>
                </li>
              </ul>
            </template>
          </li>
        </ol>
        <button
          type="button"
          class="tm-button tm-primary"
          :disabled="!readyProgram"
          @click="$emit('activate', selected.id)"
        >
          Plan aktivieren
        </button>
      </section>

      <training-block-editor
        :key="selected.id"
        :program="selected"
        :profiles="profiles"
        :exercises="exercises"
        :history="history"
        :session="session"
        :now="now"
        :initial-week="selected.id === initialId ? initialWeek : null"
        @start="(unit, date) => $emit('start', selected, unit, date)"
      />
      <section
        v-if="selected.block && activeId !== selected.id"
        class="tm-card"
      >
        <h2>Training mit diesem Block planen</h2>
        <p>Aktiviere den Plan, damit die Termine des Blocks in deiner Übersicht erscheinen.</p>
        <button
          type="button"
          class="tm-button tm-primary"
          :disabled="!readyProgram"
          @click="$emit('activate', selected.id)"
        >
          Blockplan aktivieren
        </button>
      </section>

      <div
        v-if="undo"
        class="tm-warning tm-undo"
        role="status"
      >
        {{ undo.label }} entfernt.
        <button
          ref="undoAction"
          type="button"
          class="tm-link"
          @click="undoRemoval"
        >
          Rückgängig
        </button>
      </div>
      <section
        class="tm-card tm-week"
        aria-label="Trainingswoche"
      >
        <h2>{{ selected.block ? 'Normale Trainingswoche als Vorlage' : 'Trainingswoche' }}</h2>
        <dl class="tm-week-grid">
          <div
            v-for="day in weekdays"
            :key="day.index"
            :aria-current="day.index === today ? 'date' : null"
          >
            <dt>
              <button
                type="button"
                class="tm-link"
                :aria-pressed="selectedDay === day.index"
                @click="selectedDay = day.index"
              >
                {{ day.label }}
              </button>
            </dt>
            <dd v-if="!unitsOn(day.index).length">
              –
            </dd>
            <dd
              v-for="unit in unitsOn(day.index)"
              :key="unit.id"
            >
              {{ unit.name }}
            </dd>
          </div>
        </dl>
        <p
          v-for="day in sharedDays"
          :key="day.index"
          class="tm-warning"
        >
          {{ day.label }}: {{ unitsOn(day.index).length }} Einheiten eingeplant.
        </p>
        <div
          v-if="selectedDay !== null"
          class="tm-day-detail"
        >
          <h3>{{ weekdays.find(day => day.index === selectedDay).label }}</h3>
          <p v-if="!unitsOn(selectedDay).length">
            Für diesen Tag ist keine Einheit geplant.
          </p>
          <div
            v-for="unit in unitsOn(selectedDay)"
            :key="unit.id"
          >
            <button
              type="button"
              class="tm-link"
              @click="focusUnit(unit.id)"
            >
              {{ unit.name }} bearbeiten
            </button>
            <p>{{ unit.items.length ? 'Ca. ' + estimateWorkoutMinutes(unit) + ' Min.' : 'Noch keine Übungen' }}</p>
            <ul v-if="unit.items.length">
              <li
                v-for="item in unit.items"
                :key="item.id"
              >
                {{ item.name }}
              </li>
            </ul>
          </div>
        </div>
      </section>

      <p
        v-if="selected.block"
        class="tm-card"
      >
        Die Einheiten unten sind die Vorlage für die normale Trainingswoche. Die Termine und Werte des Blocks bearbeitest du unter „Trainingsblock“.
      </p>

      <section
        v-for="(unit, unitIndex) in selected.units"
        :key="unit.id"
        class="tm-card tm-unit"
      >
        <div class="tm-sectionhead tm-unit-header">
          <div>
            <h2
              :id="'unit-' + unit.id"
              tabindex="-1"
            >
              {{ unit.name }}
            </h2>
            <p>{{ unit.items.length }} {{ unit.items.length === 1 ? 'Übung' : 'Übungen' }} · {{ scheduledDays(unit) }}<span v-if="unit.items.length"> · ca. {{ estimateWorkoutMinutes(unit) }} Min.</span></p>
          </div>
          <app-link
            v-if="training"
            class="tm-button tm-secondary"
            to="/training"
          >
            Laufendes Training fortsetzen
          </app-link>
          <button
            v-else-if="!selected.block"
            type="button"
            class="tm-button tm-secondary"
            :disabled="!ready(unit)"
            @click="$emit('start', selected, unit)"
          >
            <b-icon
              aria-hidden="true"
              icon="play-fill"
            /> Einheit starten
          </button>
        </div>
        <workout-muscle-balance
          :items="unit.items"
          :profiles="profiles"
          :unit="unit.id"
          @choose="addExercise(unit, $event)"
          @replace="replaceExercise(unit, $event)"
          @reduce="reduceExercise(unit, $event)"
        />
        <details class="tm-unit-settings">
          <summary>Name und Trainingstage</summary>
          <label>Name der Einheit<input
            :value="unit.name"
            maxlength="80"
            @change="restoreName(unit, $event)"
          ></label>
          <fieldset>
            <legend>Wöchentlich trainieren am</legend>
            <div class="tm-day-list">
              <label
                v-for="day in weekdays"
                :key="day.index"
              >
                <input
                  v-model="unit.days"
                  type="checkbox"
                  :value="day.index"
                >
                <span :title="day.label">{{ day.label }}</span>
              </label>
            </div>
          </fieldset>
          <button
            v-if="selected.type === 'split' && selected.units.length > 2"
            type="button"
            class="tm-link"
            @click="removeItem(selected.units, unitIndex)"
          >
            Einheit entfernen
          </button>
        </details>

        <div class="tm-prescriptions">
          <exercise-prescription
            v-for="(exercise, index) in unit.items"
            :key="exercise.id"
            :exercise="exercise"
            :profile="profiles[exercise.id]"
            :show-purpose="true"
            :program-id="selected.id"
            :first="index === 0"
            :last="index === unit.items.length - 1"
            @update="Object.assign(exercise, $event)"
            @move="move(unit, index, $event)"
            @remove="removeItem(unit.items, index)"
          />
        </div>
        <p
          v-if="unit.items.length && !ready(unit)"
          class="tm-warning"
          role="status"
        >
          Prüfe die Vorgaben der Übungen, bevor du die Einheit startest.
        </p>
        <div class="tm-add-exercise">
          <exercise-picker
            :exercises="available(unit)"
            @select="addExercise(unit, $event)"
          />
          <app-link
            class="tm-link"
            :to="{ path: '/uebungen', query: { unit: unit.id } }"
          >
            Übungsbibliothek
          </app-link>
        </div>
      </section>

      <button
        v-if="selected.type === 'split'"
        class="tm-button tm-secondary"
        type="button"
        @click="addUnit"
      >
        <b-icon
          aria-hidden="true"
          icon="plus-lg"
        /> Weitere Einheit hinzufügen
      </button>
    </div>
  </div>
</template>

<script>
import ExercisePicker from './ExercisePicker.vue';
import TrainingBlockEditor from './TrainingBlockEditor.vue';
import ExerciseFilter from './ExerciseFilter.vue';
import { estimateWorkoutMinutes } from '../shared/workoutSets';
import { exerciseFilterOptions } from '../shared/exerciseSearch';
import WorkoutMuscleBalance from './WorkoutMuscleBalance.vue';
import ExercisePrescription from './ExercisePrescription.vue';
import { isProgramReady, newProgram, newUnit, planItem, splitTemplates, suggestedExercises, suggestionPool, validPrescription, weeklyReview } from '../shared/workoutPlans';

const weekdays = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag']
  .map((label, index) => ({ label, index: (index + 1) % 7 }));

const types = [
  { type: 'standard', label: 'Standardplan', description: 'Dieselbe Einheit an deinen gewählten Trainingstagen.' },
  { type: 'split', label: 'Splitplan', description: 'Verschiedene Einheiten an verschiedenen Tagen, etwa Ober- und Unterkörper.' }
];

export default {
  name: 'PlanWorkspace',
  components: { TrainingBlockEditor, ExercisePicker, ExerciseFilter, ExercisePrescription, WorkoutMuscleBalance },
  props: {
    programs: { type: Array, required: true },
    history: { type: Array, default: () => [] },
    session: { type: Object, default: null },
    now: { type: Number, required: true },
    profiles: { type: Object, default: () => ({}) },
    activeId: { type: String, default: null },
    exercises: { type: Array, required: true },
    initialId: { type: String, default: '' },
    initialWeek: { type: Number, default: null },
    authenticated: Boolean,
    training: Boolean,
    today: { type: Number, required: true }
  },
  emits: ['create', 'activate', 'remove', 'start'],
  data() {
    return { selectedId: this.programs.find(program => program.id === this.initialId)?.id || this.activeId || this.programs[0]?.id, creating: !this.programs.length, name: '', type: 'standard', splitTemplate: 'upper-lower', splitTemplates, weekdays, types, selectedDay: null, reviewOpen: false, guided: false, goal: 'Ganzkörper', minutes: 20, equipment: [], proposalChanges: {}, undo: null };
  },
  computed: {
    selected() { return this.programs.find(program => program.id === this.selectedId); },
    sharedDays() { return this.weekdays.filter(day => this.unitsOn(day.index).length > 1); },
    availableEquipment() {
      return exerciseFilterOptions(this.exercises, 'equipment').filter(device =>
        device !== 'Ohne Geräte' && device !== 'Keine Angabe' && !this.equipment.includes(device));
    },
    proposals() {
      if (!this.guided) return [];
      const template = this.splitTemplates.find(choice => choice.id === this.splitTemplate);
      const names = this.type === 'split' ? template.units : [this.name || 'Deine Einheit'];
      return names.map((name, unitIndex) => {
        const goal = this.type === 'split' && this.splitTemplate !== 'custom' ? name : this.goal;
        const settings = { goal, equipment: this.equipment, minutes: this.minutes };
        const items = suggestedExercises(this.exercises, settings).map((exercise, index) =>
          this.exercises.find(candidate => candidate.id === this.proposalChanges[unitIndex + ':' + index]) ?? exercise);
        return { name, goal, items, minutes: estimateWorkoutMinutes({ items: items.map(planItem) }) };
      });
    },
    reviewDays() { return weeklyReview(this.selected?.units ?? []); },
    readyProgram() { return isProgramReady(this.selected); },
    setupAction() {
      const units = this.selected?.units ?? [];
      const withoutExercises = units.find(unit => !unit.items.length);
      if (withoutExercises) return {
        key: 'exercises', unit: withoutExercises, description: withoutExercises.name + ': Übungen hinzufügen', label: 'Übungen hinzufügen'
      };
      const invalid = units.find(unit => unit.items.some(exercise => !validPrescription(exercise)));
      if (invalid) return {
        key: 'exercises', unit: invalid, description: invalid.name + ': Vorgaben einer Übung prüfen', label: 'Vorgaben prüfen'
      };
      const unscheduled = units.find(unit => !unit.days.length);
      if (unscheduled) return {
        key: 'days', unit: unscheduled, description: unscheduled.name + ': Trainingstage wählen', label: 'Trainingstage wählen'
      };
      return { key: 'review', description: 'Prüfe deine Trainingswoche und aktiviere den Plan.', label: 'Woche prüfen' };
    }
  },
  watch: {
    splitTemplate: 'resetProposalChanges',
    type: 'resetProposalChanges',
    goal: 'resetProposalChanges',
    minutes: 'resetProposalChanges',
    equipment: 'resetProposalChanges'
  },
  methods: {
    estimateWorkoutMinutes,
    replaceExercise(unit, { from, to }) {
      const index = unit.items.findIndex(item => item.id === from);
      if (index >= 0 && !unit.items.some(item => item.id === to.id)) unit.items.splice(index, 1, planItem(to));
    },
    reduceExercise(unit, id) {
      const item = unit.items.find(exercise => exercise.id === id);
      if (item?.sets > 1) item.sets--;
    },
    resetProposalChanges() { this.proposalChanges = {}; },
    selectEquipment(device) {
      if (device && !this.equipment.includes(device)) this.equipment = [...this.equipment, device];
    },
    proposalAlternatives(proposal) {
      const included = new Set(proposal.items.map(exercise => exercise.id));
      return suggestionPool(this.exercises, { goal: proposal.goal, equipment: this.equipment }).filter(exercise => !included.has(exercise.id));
    },
    changeProposal(unitIndex, index, id) { this.proposalChanges[unitIndex + ':' + index] = id; },
    begin() { this.creating = true; this.name = ''; this.type = 'standard'; this.splitTemplate = 'upper-lower'; this.guided = false; this.undo = null; },
    open(program) { this.selectedId = program.id; this.creating = false; this.selectedDay = null; this.reviewOpen = false; this.undo = null; },
    typeLabel(type) { return types.find(choice => choice.type === type)?.label; },
    create() {
      if (!this.name || (this.guided && this.proposals.some(proposal => !proposal.items.length))) return;
      const program = newProgram(this.name, this.type, [], this.splitTemplate);
      if (this.guided) {
        program.units.forEach((unit, index) => {
          unit.items = this.proposals[index].items.map(planItem);
        });
      }
      this.$emit('create', program);
      this.open(program);
    },
    removePlan() {
      const remaining = this.programs.find(program => program.id !== this.selectedId);
      this.$emit('remove', this.selectedId);
      if (remaining) this.open(remaining);
      else this.begin();
    },
    addUnit() {
      this.selected.units.push(newUnit('Weitere Einheit'));
    },
    focusSetupAction() {
      const { unit, key } = this.setupAction;
      if (key === 'review') {
        this.reviewOpen = true;
        this.$nextTick(() => this.$refs.weeklyReviewSection?.focus());
        return;
      }

      const section = document.getElementById('unit-' + unit.id)?.closest('.tm-unit');
      if (key === 'days') {
        const settings = section?.querySelector('.tm-unit-settings');
        if (settings) settings.open = true;
        settings?.querySelector('input[type="checkbox"]')?.focus();
      } else if (unit.items.length) {
        const invalid = unit.items.findIndex(exercise => !validPrescription(exercise));
        const values = section?.querySelectorAll('.tm-prescription')[invalid]?.querySelector('details');
        if (values) values.open = true;
        values?.querySelector('input')?.focus();
      } else {
        section?.querySelector('.tm-add-exercise input')?.focus();
      }
    },
    focusUnit(id) { document.getElementById('unit-' + id)?.focus(); },
    removeItem(items, index) {
      const [item] = items.splice(index, 1);
      this.undo = { items, item, index, label: item.name };
      this.$nextTick(() => this.$refs.undoAction?.focus());
    },
    undoRemoval() {
      const { items, item, index } = this.undo;
      if (!items.some(entry => entry.id === item.id)) items.splice(index, 0, item);
      this.undo = null;
    },
    unitsOn(day) { return this.selected.units.filter(unit => unit.days.includes(day)); },
    scheduledDays(unit) {
      return weekdays.filter(day => unit.days.includes(day.index)).map(day => day.label.slice(0, 2)).join(', ') || 'Keine festen Tage';
    },
    restoreName(item, event) {
      const input = event.target;
      item.name = input.value.trim() || item.name;
      input.value = item.name;
    },
    available(unit) { return this.exercises.filter(exercise => !unit.items.some(item => item.id === exercise.id)); },
    addExercise(unit, exercise) {
      if (this.available(unit).some(candidate => candidate.id === exercise.id)) unit.items.push(planItem(exercise));
    },
    move(unit, index, offset) {
      const [exercise] = unit.items.splice(index, 1);
      unit.items.splice(index + offset, 0, exercise);
    },
    ready(unit) { return unit.items.length > 0 && unit.items.every(validPrescription); }
  }
};
</script>
