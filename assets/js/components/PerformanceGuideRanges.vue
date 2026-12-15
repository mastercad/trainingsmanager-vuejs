<template>
  <div>
    <h4>Persönliche Grenzwerte prüfen</h4>
    <p>Trage den akzeptablen Bereich und darin den Zielbereich ein. Die Einstufung gilt für dieses Ziel und beruht auf deinen Vorgaben.</p>
    <ul v-if="ranges.length">
      <li
        v-for="range in ranges"
        :key="range.metric"
      >
        <strong>{{ fields[range.metric] }}</strong>
        <template v-if="Number.isFinite(observed[range.metric])">
          · {{ number(observed[range.metric]) }} · {{ rangeStatus(range, observed[range.metric]) }}
        </template>
        <template v-else>
          · Messwert fehlt
        </template>
        <div>
          Zu wenig unter {{ number(range.minimum) }} · optimal im persönlichen Zielbereich {{ number(range.idealLow) }}–{{ number(range.idealHigh) }} ·
          zu viel über {{ number(range.maximum) }}. Dazwischen innerhalb der akzeptablen {{ number(range.minimum) }}–{{ number(range.maximum) }} bedeutet genug.
        </div>
      </li>
    </ul>
    <p v-else>
      Für dieses Ziel sind noch keine persönlichen Grenzwerte hinterlegt.
    </p>
    <details>
      <summary>Grenzwerte eintragen oder ändern</summary>
      <form
        class="tm-fields"
        @submit.prevent="save"
      >
        <label>Messgröße für den Zielbereich
          <select
            v-model="draft.metric"
            @change="selectMetric"
          >
            <option
              v-for="(label, metric) in fields"
              :key="metric"
              :value="metric"
            >{{ label }}</option>
          </select>
        </label>
        <label
          v-for="(label, field) in limits"
          :key="field"
        >
          {{ label }}
          <input
            v-model.number="draft[field]"
            type="number"
            step="0.01"
            required
          >
        </label>
        <button
          type="submit"
          class="tm-button tm-primary"
          :disabled="!valid"
        >
          Grenzwerte speichern
        </button>
        <p v-if="!valid">
          Die Untergrenze und Obergrenze müssen den Zielbereich einschließen.
        </p>
      </form>
    </details>
  </div>
</template>

<script>
import { rangeStatus } from '../shared/performanceAnalysis';

const limits = { minimum: 'Akzeptabel ab', idealLow: 'Zielbereich ab', idealHigh: 'Zielbereich bis', maximum: 'Akzeptabel bis' };
const empty = metric => ({ metric, minimum: null, idealLow: null, idealHigh: null, maximum: null });

export default {
  name: 'PerformanceGuideRanges',
  props: {
    ranges: { type: Array, required: true },
    observed: { type: Object, required: true },
    unit: { type: String, required: true }
  },
  emits: ['update'],
  data() { return { limits, draft: empty('effort') }; },
  computed: {
    fields() {
      return { result: 'Referenzwert (' + this.unit + ')', effort: 'Anstrengung (1–10)',
        recovery: 'Erholung (1–5)', sleep: 'Schlaf (Stunden)' };
    },
    valid() {
      const { metric, minimum, idealLow, idealHigh, maximum } = this.draft;
      const bounds = { effort: [1, 10], recovery: [1, 5], sleep: [0, 24], result: [-1000000, 1000000] }[metric];
      return [minimum, idealLow, idealHigh, maximum].every(Number.isFinite)
        && minimum >= bounds[0] && maximum <= bounds[1] && minimum <= idealLow && idealLow <= idealHigh && idealHigh <= maximum;
    }
  },
  mounted() { this.selectMetric(); },
  methods: {
    rangeStatus,
    number(value) { return value.toLocaleString('de-DE', { maximumFractionDigits: 2 }); },
    selectMetric() { this.draft = { ...(this.ranges.find(range => range.metric === this.draft.metric) ?? empty(this.draft.metric)) }; },
    save() {
      if (!this.valid) return;
      this.$emit('update', [...this.ranges.filter(range => range.metric !== this.draft.metric), { ...this.draft }]);
    }
  }
};
</script>
