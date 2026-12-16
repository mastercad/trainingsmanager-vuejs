<template>
  <section
    class="tm-card tm-training-block"
    aria-label="Trainingsblock"
  >
    <h2>Trainingsblock</h2>
    <template v-if="!program.block">
      <p>Plane mehrere Wochen mit eigenen Trainingstagen, Übungen und Vorgaben. Die erste Woche übernimmt deine aktuelle Trainingswoche.</p>
      <button
        type="button"
        class="tm-button tm-primary"
        :disabled="!ready"
        @click="createBlock"
      >
        Trainingsblock anlegen
      </button>
      <p v-if="!ready">
        Lege zuerst die Übungen und Trainingstage des Plans fest.
      </p>
    </template>
    <template v-else>
      <div
        class="tm-active-filters"
        aria-label="Blockwoche auswählen"
      >
        <button
          v-for="(week, index) in program.block.weeks"
          :key="index"
          type="button"
          class="tm-button tm-secondary"
          :aria-pressed="index === selectedWeek"
          @click="selectedWeek = index"
        >
          Woche {{ index + 1 }} · {{ dateLabel(weekDate(index)) }}
        </button>
      </div>
      <h3>Woche {{ selectedWeek + 1 }} · {{ dateLabel(weekDate(selectedWeek)) }} bis {{ dateLabel(weekDate(selectedWeek, 6)) }}</h3>
      <details
        v-if="selectedDates.length"
        class="tm-block-dates"
      >
        <summary>Termine in Woche {{ selectedWeek + 1 }}</summary>
        <ul>
          <li
            v-for="appointment in selectedDates"
            :key="appointment.date + ':' + appointment.unit.id"
          >
            {{ dateLabel(appointment.date) }} · {{ appointment.unit.name }}
            <span
              v-if="appointment.status"
              class="tm-chip"
            >{{ appointment.status }}</span>
            <template v-if="appointment.date <= today">
              <app-link
                v-if="session"
                class="tm-button tm-secondary"
                to="/training"
              >
                Laufendes Training fortsetzen
              </app-link>
              <button
                v-else
                type="button"
                class="tm-button tm-secondary"
                :disabled="!appointment.unit.items.every(validPrescription)"
                @click="$emit('start', appointment.unit, appointment.date)"
              >
                {{ appointment.action }}
              </button>
            </template>
            <span v-else>Geplant</span>
          </li>
        </ul>
      </details>
      <nav
        v-if="week.units.length > 1"
        class="tm-split-units"
        aria-label="Training für diese Woche auswählen"
      >
        <button
          v-for="unit in week.units"
          :key="unit.id"
          type="button"
          class="tm-plan-choice"
          :aria-pressed="activeUnit?.id === unit.id"
          @click="selectedUnit = unit.id"
        >
          {{ unit.name }}
        </button>
      </nav>
      <article
        v-if="activeUnit"
        :key="activeUnit.id"
        class="tm-block-unit"
      >
        <h3>Training: {{ activeUnit.name }}</h3>
        <fieldset>
          <legend>Trainingstage für {{ activeUnit.name }}</legend>
          <div class="tm-day-list">
            <label
              v-for="day in weekdays"
              :key="day.index"
            >
              <input
                v-model="activeUnit.days"
                type="checkbox"
                :value="day.index"
                :disabled="!activeUnit.items.length"
              >
              {{ day.label }}
            </label>
          </div>
        </fieldset>
        <div class="tm-add-exercise">
          <label class="tm-unit-area">Was möchtest du hier trainieren?
            <select
              :value="unitTrainingArea(activeUnit, program.type)"
              @change="activeUnit.trainingArea = $event.target.value"
            >
              <option value="Ganzkörper">Alle Bereiche</option>
              <option
                v-for="area in trainingAreas"
                :key="area"
                :value="area"
              >{{ area }}</option>
            </select>
          </label>
          <exercise-picker
            :key="selectedWeek + ':' + activeUnit.id"
            :catalogue="exercises"
            :area="unitTrainingArea(activeUnit, program.type)"
            :goal="program.prescriptionGoal ?? ''"
            :exercises="exercises.filter(exercise => !activeUnit.items.some(item => item.id === exercise.id))"
            :library="{ path: '/uebungen', query: { unit: blockUnitTarget(program.id, selectedWeek, activeUnit.id) } }"
            :library-label="'Übungsbibliothek für ' + activeUnit.name + ' öffnen'"
            @select="addItem(activeUnit, $event)"
          />
        </div>
        <h3 class="tm-unit-exercises-heading">
          Übungen für dieses Training
        </h3>
        <p
          v-if="!activeUnit.items.length"
          class="tm-unit-empty"
        >
          Noch keine Übungen. Suche nach einer Übung oder öffne die Übungsbibliothek.
        </p>
        <div class="tm-prescriptions">
          <exercise-prescription
            v-for="(item, index) in activeUnit.items"
            :key="item.id"
            :exercise="item"
            :order-group="'block-' + program.id + '-' + selectedWeek + '-' + activeUnit.id"
            :position="index"
            :training-area="unitTrainingArea(activeUnit, program.type)"
            :plan-goal="program.prescriptionGoal ?? ''"
            :profile="profiles[item.id]"
            :show-purpose="true"
            :program-id="program.id"
            :first="index === 0"
            :last="index === activeUnit.items.length - 1"
            @update="Object.assign(item, $event)"
            @remove="removeItem(activeUnit, index)"
            @move="moveItem(activeUnit, index, $event)"
            @reorder="moveItem(activeUnit, $event, index - $event)"
          />
        </div>
      </article>
      <details
        v-if="weekChanges"
        class="tm-block-settings"
      >
        <summary>Was ändert sich zur vorigen Woche?</summary>
        <p>Geplante Zeit einschließlich Pausen: etwa {{ weekChanges.oldMinutes }} Minuten zuvor, etwa {{ weekChanges.newMinutes }} Minuten in dieser Woche.</p>
        <ul v-if="weekChanges.changes.length">
          <li
            v-for="change in weekChanges.changes"
            :key="change"
          >
            {{ change }}
          </li>
        </ul>
        <p v-else>
          Die Trainingstage und Vorgaben sind gleich geblieben.
        </p>
        <p>Übernimm eine vertraute Woche, wenn du erst sehen möchtest, wie du mit den Übungen zurechtkommst. Wenn du etwas änderst, helfen dir die protokollierten Werte und dein Eindruck bei der Entscheidung.</p>
      </details>
      <details class="tm-block-settings">
        <summary>Block verwalten</summary>
        <div class="tm-fields">
          <label>Blockstart
            <input
              type="date"
              :value="program.block.start"
              min="2000-01-01"
              max="2099-12-19"
              :disabled="Boolean(usedWeeks.size)"
              @change="changeStart"
            >
          </label>
        </div>
        <p
          v-if="startError"
          class="tm-warning"
          role="alert"
        >
          {{ startError }}
        </p>
        <p>Für eine Ruhewoche lässt du die Trainingstage frei. Die Termine des Blocks gelten für diesen Plan bis zum Ende der letzten Blockwoche.</p>
        <div class="tm-item-actions">
          <button
            type="button"
            class="tm-button tm-secondary"
            :disabled="!canAppendWeek || !validWeek"
            @click="addWeek"
          >
            Letzte Woche kopieren und anhängen
          </button>
          <button
            v-if="program.block.weeks.length > 2 && !usedWeeks.has(program.block.weeks.length - 1)"
            type="button"
            class="tm-button tm-secondary"
            @click="removeLastWeek"
          >
            Letzte Woche entfernen
          </button>
        </div>
        <details v-if="!usedWeeks.size">
          <summary>Trainingsblock entfernen</summary>
          <p>Danach gilt wieder die normale Trainingswoche dieses Plans.</p>
          <button
            type="button"
            class="tm-button tm-secondary"
            @click="removeBlock"
          >
            Block entfernen und normale Woche nutzen
          </button>
        </details>
      </details>
      <app-link
        :to="{ path: '/verlauf', query: { plan: program.id } }"
        class="tm-button tm-secondary tm-block-report"
      >
        Trainingsblock im Verlauf auswerten
      </app-link>
    </template>
  </section>
</template>

<script>
import { comparePlannedWeeks } from '../shared/beginnerPlanReview';
import ExercisePicker from './ExercisePicker.vue';
import ExercisePrescription from './ExercisePrescription.vue';
import { blockEntries, blockUnitTarget, blockWeekDate, blockWeekIndex, copiedBlockWeek, latestBlockDate, localTrainingDate, validBlockStart } from '../shared/trainingBlocks';
import { availableTrainingAreas, isProgramReady, planItem, unitTrainingArea, validPrescription } from '../shared/workoutPlans';

const weekdays = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag']
  .map((label, index) => ({ label, index: (index + 1) % 7 }));

export default {
  name: 'TrainingBlockEditor',
  components: { ExercisePicker, ExercisePrescription },
  props: {
    profiles: { type: Object, default: () => ({}) },
    program: { type: Object, required: true },
    exercises: { type: Array, required: true },
    history: { type: Array, required: true },
    session: { type: Object, default: null },
    now: { type: Number, required: true },
    initialWeek: { type: Number, default: null },
    initialUnit: { type: String, default: '' }
  },
  emits: ['start'],
  data() {
    const { block } = this.program;
    const week = block && (this.initialWeek ?? blockWeekIndex(block, localTrainingDate(this.now)));
    const selectedWeek = block ? Math.max(0, Math.min(week, block.weeks.length - 1)) : 0;
    return { selectedWeek, selectedUnit: this.initialUnit, startError: '', weekdays };
  },
  computed: {
    trainingAreas() {
      const current = unitTrainingArea(this.activeUnit, this.program?.type);
      return availableTrainingAreas(this.exercises, this.program?.prescriptionGoal, current);
    },
    weekChanges() {
      if (!this.selectedWeek) return null;
      return comparePlannedWeeks(this.program.block.weeks[this.selectedWeek - 1].units, this.week.units);
    },
    ready() { return isProgramReady(this.program); },
    week() { return this.program.block.weeks[this.selectedWeek]; },
    activeUnit() { return this.week.units.find(unit => unit.id === this.selectedUnit) ?? this.week.units[0]; },
    usedWeeks() {
      return new Set(blockEntries(this.program, [...this.history, ...(this.session ? [this.session] : [])])
        .map(entry => blockWeekIndex(this.program.block, entry.scheduledFor)));
    },
    today() { return localTrainingDate(this.now); },
    selectedDates() {
      return Array.from({ length: 7 }, (_, index) => {
        const date = this.weekDate(this.selectedWeek, index);
        const weekday = new Date(date + 'T00:00:00Z').getUTCDay();
        return this.week.units.filter(unit => unit.days.includes(weekday)).map(unit => {
          const attempts = blockEntries(this.program, this.history)
            .filter(entry => entry.unitId === unit.id && entry.scheduledFor === date);
          const completed = attempts.some(entry => !entry.incomplete);
          const status = completed ? 'Abgeschlossen' : attempts.length ? 'Teilweise absolviert' : '';
          const action = completed ? 'Training erneut starten'
            : attempts.length ? 'Training wiederholen' : date === this.today ? 'Training starten' : 'Training nachholen';
          return { unit, date, status, action };
        });
      }).flat();
    },
    canAppendWeek() { return this.weekDate(this.program.block.weeks.length, 6) <= latestBlockDate; },
    validWeek() { return this.program.block.weeks.at(-1).units.every(unit => unit.items.every(validPrescription)); }
  },
  methods: {
    unitTrainingArea,
    validPrescription,
    blockUnitTarget,
    weekDate(index, day = 0) { return blockWeekDate(this.program.block.start, index, day); },
    dateLabel(value) {
      return new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(value + 'T00:00:00Z'));
    },
    createBlock() {
      this.program.block = { start: this.today, weeks: [
        copiedBlockWeek(this.program.units), copiedBlockWeek(this.program.units)
      ] };
    },
    changeStart(event) {
      const value = event.target.value;
      this.startError = validBlockStart(value) && blockWeekDate(value, this.program.block.weeks.length - 1, 6) <= latestBlockDate
        ? '' : 'Wähle ein Startdatum, für das alle Blockwochen im Kalender liegen.';
      if (this.startError) event.target.value = this.program.block.start;
      else this.program.block.start = value;
    },
    addWeek() {
      const { weeks } = this.program.block;
      weeks.push(copiedBlockWeek(weeks.at(-1).units));
      this.selectedWeek = weeks.length - 1;
    },
    removeLastWeek() {
      this.program.block.weeks.pop();
      this.selectedWeek = Math.min(this.selectedWeek, this.program.block.weeks.length - 1);
    },
    removeBlock() {
      delete this.program.block;
      this.selectedWeek = 0;
      this.startError = '';
    },
    addItem(unit, exercise) {
      if (!unit.items.some(item => item.id === exercise.id)) unit.items.push(planItem(exercise, this.program.prescriptionGoal ?? undefined));
    },
    removeItem(unit, index) {
      unit.items.splice(index, 1);
      if (!unit.items.length) unit.days = [];
    },
    moveItem(unit, index, offset) {
      if (!unit.items[index] || !unit.items[index + offset]) return;
      const [item] = unit.items.splice(index, 1);
      unit.items.splice(index + offset, 0, item);
    }
  }
};
</script>
