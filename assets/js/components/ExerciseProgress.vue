<template>
  <section
    class="tm-card tm-progress"
    aria-label="Fortschritt pro Übung"
  >
    <h2>Fortschritt pro Übung</h2>
    <div class="tm-fields">
      <label>Übung
        <select
          :value="selectedName"
          aria-label="Übung"
          @change="changeExercise($event.target.value)"
        >
          <option
            v-for="name in names"
            :key="name"
          >{{ name }}</option>
        </select>
      </label>
      <label>Vergleich
        <select
          :value="currentMetric"
          aria-label="Vergleich"
          @change="metric = $event.target.value"
        >
          <option
            v-for="choice in metrics"
            :key="choice.value"
            :value="choice.value"
          >{{ choice.label }}</option>
        </select>
      </label>
      <label>Einheiten im Diagramm
        <select
          v-model.number="limit"
          aria-label="Einheiten im Diagramm"
        >
          <option :value="6">Letzte 6</option>
          <option :value="12">Letzte 12</option>
          <option :value="Infinity">Alle</option>
        </select>
      </label>
    </div>
    <label class="tm-progress-checkbox"><input
      v-model="includeIncomplete"
      type="checkbox"
    > Teilweise absolvierte Einheiten einbeziehen</label>
    <template v-if="points.length">
      <p v-if="points.length === 1">
        Nach einer weiteren Einheit kannst du die Werte vergleichen.
      </p>
      <p
        v-else
        class="tm-progress-comparison"
      >
        {{ comparison }}
      </p>
      <p class="tm-date">
        {{ metricDetails.label }} pro Einheit
      </p>
      <ol class="tm-progress-list">
        <li
          v-for="point in points"
          :key="point.id"
        >
          <time :datetime="new Date(point.date).toISOString()">{{ dateLabel(point.date) }}</time>
          <span
            class="tm-progress-track"
            aria-hidden="true"
          ><span :style="{ width: point.value / maximum * 100 + '%' }" /></span>
          <strong>{{ displayNumber(point.value) }} {{ metricDetails.unit }}<small v-if="point.incomplete">Teilweise absolviert</small></strong>
        </li>
      </ol>
      <p class="tm-progress-last">
        Zuletzt erfasst: {{ displayNumber(lastValue) }} {{ metricDetails.unit }}.
      </p>
    </template>
    <p v-else>
      Für diese Auswahl gibt es keine erfassten Werte für {{ metricDetails.empty }}.
    </p>
    <section
      v-if="strengthComparison.length"
      class="tm-set-comparison"
      aria-label="Kraftsätze im Vergleich"
    >
      <h3>Kraftsätze im Vergleich</h3>
      <p v-if="strengthComparison.length === 1">
        Nach einem weiteren Training kannst du die Sätze vergleichen.
      </p>
      <div
        v-else
        class="tm-fields"
      >
        <label>Erste Einheit
          <select
            :value="strengthComparison[0].startedAt"
            @change="strengthFirst = Number($event.target.value)"
          >
            <option
              v-for="entry in strengthSessions"
              :key="entry.startedAt"
              :value="entry.startedAt"
              :disabled="entry.startedAt === strengthComparison[1].startedAt"
            >{{ strengthSessionLabel(entry) }}</option>
          </select>
        </label>
        <label>Zweite Einheit
          <select
            :value="strengthComparison[1].startedAt"
            @change="strengthSecond = Number($event.target.value)"
          >
            <option
              v-for="entry in strengthSessions"
              :key="entry.startedAt"
              :value="entry.startedAt"
              :disabled="entry.startedAt === strengthComparison[0].startedAt"
            >{{ strengthSessionLabel(entry) }}</option>
          </select>
        </label>
      </div>
      <div class="tm-fields">
        <article
          v-for="entry in strengthComparison"
          :key="entry.startedAt"
          class="tm-card"
        >
          <h4>{{ strengthSessionLabel(entry) }}</h4>
          <p v-if="entry.incomplete">
            Teilweise absolviert
          </p>
          <ol>
            <li
              v-for="(set, index) in entry.sets"
              :key="set.slot || index"
            >
              <strong>Satz {{ set.slot?.split(':').at(-1) || index + 1 }}</strong>
              <span>{{ set.weight > 0 ? displayNumber(set.weight) + ' kg × ' : '' }}{{ set.reps }} {{ set.reps === 1 ? 'Wiederholung' : 'Wiederholungen' }}</span>
              <small>{{ set.effort == null ? 'Anstrengung ohne Angabe' : 'Anstrengung ' + set.effort + ' von 10' }}</small>
            </li>
          </ol>
        </article>
      </div>
    </section>
    <section
      v-if="treadmillComparison.length"
      class="tm-treadmill-comparison"
      aria-label="Laufband im Vergleich"
    >
      <h3>Laufband im Vergleich</h3>
      <p v-if="treadmillComparison.length === 1">
        Nach einem weiteren Training kannst du die Einstellungen vergleichen.
      </p>
      <div class="tm-fields">
        <article
          v-for="entry in treadmillComparison"
          :key="entry.startedAt"
          class="tm-card"
        >
          <h4>{{ dateLabel(entry.finishedAt) }}</h4>
          <p v-if="entry.incomplete">
            Teilweise absolviert
          </p>
          <section
            v-for="(set, index) in entry.rounds"
            :key="set.slot || index"
          >
            <h5>Durchgang {{ index + 1 }} · {{ displayNumber(set.duration) }} Sekunden</h5>
            <ol v-if="set.treadmillPhases?.length">
              <li
                v-for="(phase, phaseIndex) in set.treadmillPhases"
                :key="phase.at"
              >
                {{ elapsed(phase.at) }}–{{ elapsed(set.treadmillPhases[phaseIndex + 1]?.at ?? set.duration) }} ·
                <span v-if="phase.speed != null">{{ displayNumber(phase.speed) }} km/h ·</span>
                {{ phase.incline == null ? 'Steigung ohne Angabe' : displayNumber(phase.incline) + ' % Steigung' }}
              </li>
            </ol>
            <p v-else>
              Tempo und Steigung wurden für diesen Durchgang nicht erfasst.
            </p>
          </section>
        </article>
      </div>
    </section>
  </section>
</template>

<script>
import { exerciseProgress, metricValue, strengthSessions, treadmillComparison } from '../shared/trainingProgress';

const metrics = [
  { value: 'reps', label: 'Meiste Wiederholungen in einem Satz', unit: 'Wdh.', empty: 'Wiederholungen' },
  { value: 'weight', label: 'Höchstes Zusatzgewicht', unit: 'kg', empty: 'Zusatzgewicht' },
  { value: 'duration', label: 'Längster Durchgang', unit: 's', empty: 'Dauer' },
  { value: 'distance', label: 'Größte Strecke in einem Durchgang', unit: 'm', empty: 'Strecke' }
];

export default {
  name: 'ExerciseProgress',
  props: { history: { type: Array, required: true } },
  data() {
    return { selected: '', metric: '', metrics, limit: 6, includeIncomplete: false, strengthFirst: null, strengthSecond: null };
  },
  computed: {
    names() {
      return [...new Set(this.history.flatMap(entry => entry.logs.map(set => set.name)))].sort((a, b) => a.localeCompare(b, 'de'));
    },
    selectedName() { return this.names.includes(this.selected) ? this.selected : this.history.find(entry => entry.logs.length)?.logs[0]?.name || ''; },
    currentMetric() {
      if (this.metric) return this.metric;
      const sets = this.history.flatMap(entry => entry.logs).filter(set => set.name === this.selectedName);
      return this.metrics.find(choice => sets.some(set => metricValue(set, choice.value) !== null))?.value || 'reps';
    },
    metricDetails() { return this.metrics.find(choice => choice.value === this.currentMetric); },
    points() { return exerciseProgress(this.history, this.selectedName, this.currentMetric, this.limit, this.includeIncomplete); },
    strengthSessions() { return strengthSessions(this.history, this.selectedName, this.includeIncomplete); },
    strengthComparison() {
      const first = this.strengthSessions.find(entry => entry.startedAt === this.strengthFirst) ?? this.strengthSessions[0];
      if (!first) return [];
      const remaining = this.strengthSessions.filter(entry => entry.startedAt !== first.startedAt);
      const second = remaining.find(entry => entry.startedAt === this.strengthSecond) ?? remaining[0];
      return second ? [first, second] : [first];
    },
    treadmillComparison() { return treadmillComparison(this.history, this.selectedName, this.includeIncomplete); },
    maximum() { return Math.max(1, ...this.points.map(point => point.value)); },
    lastValue() { return metricValue(this.points.at(-1).sets.at(-1), this.currentMetric); },
    comparison() {
      const delta = this.points.at(-1).value - this.points.at(-2).value;
      if (Math.abs(delta) < .001) return 'Gleicher Wert wie in der vorherigen Einheit';
      return this.displayNumber(Math.abs(delta)) + ' ' + this.metricDetails.unit + (delta > 0 ? ' mehr' : ' weniger') + ' als in der vorherigen Einheit';
    }
  },
  watch: {
    selectedName() {
      this.metric = '';
      this.strengthFirst = this.strengthSecond = null;
    }
  },
  methods: {
    strengthSessionLabel(entry) {
      const time = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' }).format(new Date(entry.finishedAt));
      return [this.dateLabel(entry.finishedAt), time + ' Uhr', entry.name].filter(Boolean).join(' · ');
    },
    changeExercise(name) { this.selected = name; this.metric = ''; },
    elapsed(value) { return Math.floor(value / 60) + ':' + String(value % 60).padStart(2, '0'); },
    displayNumber(value) { return value.toLocaleString('de-DE', { maximumFractionDigits: 2 }); },
    dateLabel(value) { return new Date(value).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }); }
  }
};
</script>
