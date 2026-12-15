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
        class="tm-button tm-secondary"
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
      <p>Im aktiven Plan gelten die Termine und Vorgaben des Blocks. Außerhalb des Blockzeitraums stehen keine Einheiten aus diesem Plan an.</p>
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
      <p>Änderungen gelten für kommende Starts. Für bereits gestartete Einheiten bleiben die damaligen Vorgaben im Verlauf. Für eine Ruhewoche lässt du die Trainingstage frei.</p>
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
                class="tm-link"
                to="/training"
              >
                Laufendes Training fortsetzen
              </app-link>
              <button
                v-else
                type="button"
                class="tm-link"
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
      <article
        v-for="unit in week.units"
        :key="unit.id"
        class="tm-block-unit"
      >
        <h4>{{ unit.name }}</h4>
        <fieldset>
          <legend>Trainingstage für {{ unit.name }}</legend>
          <div class="tm-day-list">
            <label
              v-for="day in weekdays"
              :key="day.index"
            >
              <input
                v-model="unit.days"
                type="checkbox"
                :value="day.index"
                :disabled="!unit.items.length"
              >
              {{ day.label }}
            </label>
          </div>
        </fieldset>
        <exercise-prescription
          v-for="(item, index) in unit.items"
          :key="item.id"
          :exercise="item"
          :profile="profiles[item.id]"
          :show-purpose="true"
          :program-id="program.id"
          :first="index === 0"
          :last="index === unit.items.length - 1"
          @update="Object.assign(item, $event)"
          @remove="removeItem(unit, index)"
          @move="moveItem(unit, index, $event)"
        />
        <exercise-picker
          :key="selectedWeek + ':' + unit.id"
          :exercises="exercises.filter(exercise => !unit.items.some(item => item.id === exercise.id))"
          @select="addItem(unit, $event)"
        />
        <app-link
          class="tm-link"
          :to="{ path: '/uebungen', query: { unit: blockUnitTarget(program.id, selectedWeek, unit.id) } }"
        >
          Übungsbibliothek für {{ unit.name }} öffnen
        </app-link>
      </article>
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
          class="tm-link"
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
      <app-link
        :to="{ path: '/verlauf', query: { plan: program.id } }"
        class="tm-link"
      >
        Trainingsblock im Verlauf auswerten
      </app-link>
    </template>
  </section>
</template>

<script>
import ExercisePicker from './ExercisePicker.vue';
import ExercisePrescription from './ExercisePrescription.vue';
import { blockEntries, blockUnitTarget, blockWeekDate, blockWeekIndex, copiedBlockWeek, latestBlockDate, localTrainingDate, validBlockStart } from '../shared/trainingBlocks';
import { isProgramReady, planItem, validPrescription } from '../shared/workoutPlans';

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
    initialWeek: { type: Number, default: null }
  },
  emits: ['start'],
  data() {
    const { block } = this.program;
    const week = block && (this.initialWeek ?? blockWeekIndex(block, localTrainingDate(this.now)));
    const selectedWeek = block ? Math.max(0, Math.min(week, block.weeks.length - 1)) : 0;
    return { selectedWeek, startError: '', weekdays };
  },
  computed: {
    ready() { return isProgramReady(this.program); },
    week() { return this.program.block.weeks[this.selectedWeek]; },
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
          const action = completed ? 'Einheit erneut starten'
            : attempts.length ? 'Einheit wiederholen' : date === this.today ? 'Einheit starten' : 'Einheit nachholen';
          return { unit, date, status, action };
        });
      }).flat();
    },
    canAppendWeek() { return this.weekDate(this.program.block.weeks.length, 6) <= latestBlockDate; },
    validWeek() { return this.program.block.weeks.at(-1).units.every(unit => unit.items.every(validPrescription)); }
  },
  methods: {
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
      if (!unit.items.some(item => item.id === exercise.id)) unit.items.push(planItem(exercise));
    },
    removeItem(unit, index) {
      unit.items.splice(index, 1);
      if (!unit.items.length) unit.days = [];
    },
    moveItem(unit, index, offset) {
      const [item] = unit.items.splice(index, 1);
      unit.items.splice(index + offset, 0, item);
    }
  }
};
</script>
