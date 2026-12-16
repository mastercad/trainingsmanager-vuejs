<template>
  <section
    class="tm-card tm-training-calendar"
    aria-labelledby="calendar-week-heading"
  >
    <div class="tm-calendar-toolbar">
      <label v-if="programs.length">
        Angezeigter Plan
        <select
          :value="plan?.id ?? ''"
          @change="selectPlan($event.target.value)"
        >
          <option
            v-if="!activeId"
            value=""
          >Kein aktiver Plan</option>
          <option
            v-for="program in programs"
            :key="program.id"
            :value="program.id"
          >
            {{ program.name }}{{ program.id === activeId ? ' · aktiv' : ' · Vorschau' }}
          </option>
        </select>
      </label>
      <div
        v-if="plan"
        class="tm-calendar-controls"
        aria-label="Woche auswählen"
      >
        <button
          type="button"
          class="tm-button tm-secondary"
          aria-label="Vorherige Woche"
          @click="weekOffset--"
        >
          <b-icon
            icon="chevron-left"
            aria-hidden="true"
          />
        </button>
        <button
          type="button"
          class="tm-button tm-outline"
          @click="weekOffset = 0"
        >
          Diese Woche
        </button>
        <button
          type="button"
          class="tm-button tm-secondary"
          aria-label="Nächste Woche"
          @click="weekOffset++"
        >
          <b-icon
            icon="chevron-right"
            aria-hidden="true"
          />
        </button>
      </div>
    </div>

    <h2 id="calendar-week-heading">
      {{ dateLabel(start) }} bis {{ dateLabel(days[6].date) }}
    </h2>
    <p v-if="occurrences.some(entry => entry.preview)">
      Termine mit dem Hinweis „Vorschau“ werden erst beim Aktivieren des Plans eingeplant.
    </p>
    <template v-if="!plan">
      <p>{{ programs.length ? 'Wähle einen Plan für eine Vorschau oder aktiviere ihn, um deine Termine hier zu sehen.' : 'Lege einen Trainingsplan mit Trainingstagen an, damit hier deine Termine erscheinen.' }}</p>
      <app-link
        class="tm-button tm-primary"
        to="/trainingsplaene"
      >
        Zu den Trainingsplänen
      </app-link>
    </template>
    <template v-else>
      <p v-if="!occurrences.length">
        In dieser Woche ist kein Training geplant.
      </p>
      <ol class="tm-calendar-days">
        <li
          v-for="day in days"
          :key="day.date"
          :aria-current="day.date === today ? 'date' : null"
        >
          <h3><time :datetime="day.date">{{ dayLabel(day.date) }}</time></h3>
          <p v-if="!day.sessions.length">
            Kein Training
          </p>
          <ul
            v-else
            class="tm-calendar-sessions"
          >
            <li
              v-for="entry in day.sessions"
              :key="entry.unit.id"
            >
              <strong>{{ entry.unit.name }}</strong>
              <span>{{ entry.preview ? 'Vorschau' : occurrenceStatusLabels[occurrenceStatus(entry, today)] }}</span>
              <app-link
                v-if="canEdit(entry)"
                class="tm-button tm-outline"
                :aria-label="entry.unit.name + ' bearbeiten'"
                :to="editRoute(entry)"
              >
                Bearbeiten
              </app-link>
            </li>
          </ul>
        </li>
      </ol>
    </template>
  </section>
</template>

<script>
import { blockWeekDate, blockWeekIndex, calendarOccurrences, localTrainingDate, occurrenceStatus, occurrenceStatusLabels } from '../shared/trainingBlocks';

const weekDateFormat = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
const dayDateFormat = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'numeric' });
const localNoon = date => new Date(date + 'T12:00:00');

export default {
  name: 'TrainingCalendar',
  props: {
    programs: { type: Array, required: true },
    activeId: { type: String, default: null },
    history: { type: Array, required: true },
    versions: { type: Array, required: true },
    now: { type: Number, required: true }
  },
  data: () => ({ weekOffset: 0, occurrenceStatusLabels }),
  computed: {
    plan() {
      return this.programs.find(program => program.id === this.$route.query.plan)
        ?? this.programs.find(program => program.id === this.activeId);
    },
    active() { return this.plan?.id === this.activeId; },
    today() { return localTrainingDate(this.now); },
    start() {
      const current = localNoon(this.today);
      const offset = (current.getDay() + 6) % 7;
      return blockWeekDate(this.today, this.weekOffset, -offset);
    },
    occurrences() {
      const end = blockWeekDate(this.start, 1);
      if (this.active) return calendarOccurrences(this.plan, this.history, this.start, end, this.today, this.versions);
      const historicalEnd = end < this.today ? end : this.today;
      const past = this.start < historicalEnd
        ? calendarOccurrences(this.plan, this.history, this.start, historicalEnd, this.today, this.versions) : [];
      const previewStart = this.start > this.today ? this.start : this.today;
      const todayResults = this.start <= this.today && this.today < end
        ? calendarOccurrences(this.plan, this.history, this.today, blockWeekDate(this.today, 0, 1), this.today)
          .filter(entry => entry.result) : [];
      const future = previewStart < end ? calendarOccurrences(this.plan, [], previewStart, end, this.today)
        .filter(entry => !todayResults.some(result => result.date === entry.date && result.unit.id === entry.unit.id))
        .map(entry => ({ ...entry, preview: true })) : [];
      return [...past, ...todayResults, ...future];
    },
    days() {
      return Array.from({ length: 7 }, (_, index) => {
        const date = blockWeekDate(this.start, 0, index);
        return { date, sessions: this.occurrences.filter(entry => entry.date === date) };
      });
    }
  },
  methods: {
    occurrenceStatus,
    dateLabel(date) { return weekDateFormat.format(localNoon(date)); },
    dayLabel(date) { return dayDateFormat.format(localNoon(date)); },
    selectPlan(id) {
      this.$router.replace({ path: '/kalender', query: id ? { plan: id } : {} });
    },
    blockWeek(entry) {
      return this.plan.block ? blockWeekIndex(this.plan.block, entry.date) : -1;
    },
    canEdit(entry) {
      const week = this.blockWeek(entry);
      const units = this.plan.block ? this.plan.block.weeks[week]?.units : this.plan.units;
      return units?.some(unit => unit.id === entry.unit.id);
    },
    editRoute(entry) {
      const week = this.blockWeek(entry);
      return {
        path: '/trainingsplaene',
        query: {
          plan: this.plan.id, einheit: entry.unit.id, ansicht: week < 0 ? 'week' : 'block',
          ...(week >= 0 ? { woche: String(week + 1) } : {})
        }
      };
    }
  }
};
</script>
