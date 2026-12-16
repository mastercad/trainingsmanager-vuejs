<template>
  <details>
    <summary>Trainingsänderung für den nächsten Block prüfen</summary>
    <p>Lege einen Ausgangstest, den relevanten Trainingsreiz und eine konkrete Änderung fest. Der Abschluss vergleicht dieselbe Testvorgabe vor und nach dem Block.</p>
    <form
      class="tm-fields"
      @submit.prevent="save"
    >
      <label>Ausgangsmessung
        <select
          v-model="draft.baselineId"
          required
        >
          <option value="">Messung auswählen</option>
          <option
            v-for="point in points"
            :key="point.id"
            :value="point.id"
          >{{ dateLabel(point.date) }} · {{ number(point.value) }} {{ metric.unit }} · {{ point.variant }}</option>
        </select>
      </label>
      <label>Für das Ziel relevanter Trainingsreiz
        <select
          v-model="draft.focus"
          required
        >
          <option value="">Trainingsreiz auswählen</option>
          <option
            v-for="focus in focuses"
            :key="focus.value"
            :value="focus.value"
          >{{ focus.label }}</option>
        </select>
      </label>
      <label>Block beginnt am<input
        v-model="draft.from"
        type="date"
        required
      ></label>
      <label>Vergleichstest ab<input
        v-model="draft.to"
        type="date"
        :min="draft.from"
        required
      ></label>
      <label>Geplanter Umfang im Block ({{ minutes ? 'Minuten' : 'Sätze' }})<input
        v-model.number="draft.target"
        type="number"
        min="1"
        max="1000000"
        required
      ></label>
      <label v-if="zoneEligible">Geplante Intensitätszone (optional)
        <select v-model.number="draft.zone">
          <option :value="null">Alle erfassten Minuten</option>
          <option
            v-for="zone in 5"
            :key="zone"
            :value="zone"
          >Zone {{ zone }}</option>
        </select>
      </label>
      <label v-if="!minutes">Maximale Wiederholungsreserve für die gewerteten Sätze (optional)
        <input
          v-model.number="draft.maxReserve"
          type="number"
          min="0"
          max="30"
          step="1"
        >
      </label>
      <label>Beobachteter Engpass oder zu prüfende Erklärung<input
        v-model.trim="draft.observation"
        maxlength="240"
        required
      ></label>
      <label>Konkrete Änderung für diesen Block<input
        v-model.trim="draft.change"
        maxlength="240"
        required
      ></label>
      <label>Teilfähigkeit zum Vergleich (optional)
        <select v-model="draft.relatedId">
          <option value="">Kein zweites Ziel</option>
          <option
            v-for="entry in otherGoals"
            :key="entry.id"
            :value="entry.id"
          >{{ entry.name }}</option>
        </select>
      </label>
      <button
        type="submit"
        class="tm-button tm-primary"
        :disabled="!valid"
      >
        Blockprüfung speichern
      </button>
    </form>
    <label v-if="goal.reviewHistory?.length">Blockauswertung
      <select v-model="shown">
        <option value="">Aktueller Block</option>
        <option
          v-for="(past, index) in goal.reviewHistory"
          :key="past.from + past.to"
          :value="String(index)"
        >{{ dateLabel(past.from + 'T12:00:00') }} bis {{ dateLabel(past.to + 'T12:00:00') }}</option>
      </select>
    </label>
    <template v-if="result">
      <h4>{{ dateLabel(activeReview.from + 'T12:00:00') }} bis zum Vergleich ab {{ dateLabel(activeReview.to + 'T12:00:00') }}</h4>
      <p>{{ activeReview.observation }} · {{ activeReview.change }}</p>
      <p>Erfasst {{ number(result.current.amount) }} / {{ activeReview.target }} {{ savedMinutes ? 'Minuten' : 'Sätze' }} in {{ result.current.sessions }} Einheiten. Im unmittelbar davor liegenden, gleich langen Zeitraum waren es {{ number(result.before.amount) }}.</p>
      <p v-if="activeReview.zone != null">
        Gezählt wird Zone {{ activeReview.zone }} nach den beim Anlegen gespeicherten Grenzen {{ activeReview.zoneSettings?.limits.join(' / ') }}.
      </p>
      <p v-if="activeReview.maxReserve != null">
        Gezählt werden Sätze mit höchstens {{ activeReview.maxReserve }} geschätzten Wiederholungen in Reserve.
      </p>
      <p v-if="result.current.missing">
        Im aktuellen Block konnten {{ number(result.current.missing) }} {{ savedMinutes ? 'Minuten' : 'Sätze' }} wegen fehlender Messwerte für diese Vorgabe nicht eingeordnet werden.
      </p>
      <p v-if="result.current.efforts">
        Mittlere aufgezeichnete Anstrengung {{ number(result.current.effort) }}/10 ({{ result.current.efforts }} Werte)<template v-if="result.before.efforts">
          · vorher {{ number(result.before.effort) }}/10 ({{ result.before.efforts }} Werte)
        </template>.
      </p>
      <label v-if="shown === '' && result.followUps.length">
        Vergleichsmessung für den Block
        <select
          :value="activeReview.followUpId ?? ''"
          @change="$emit('update', { ...activeReview, followUpId: $event.target.value || null })"
        >
          <option value="">Erste passende Messung nach Blockende</option>
          <option
            v-for="point in result.followUps"
            :key="point.id"
            :value="point.id"
          >{{ dateLabel(point.date) }} · {{ number(point.value) }} {{ metric.unit }}</option>
        </select>
      </label>
      <p v-if="result.after">
        Referenztest {{ number(result.baseline.value) }} → {{ number(result.after.value) }} {{ metric.unit }} am {{ dateLabel(result.after.date) }}.
        {{ outcomeText }}
        Die Angaben vergleichen zwei Messzeitpunkte. Für die Wirkung der Trainingsänderung wäre ein eigener Nachweis nötig.
      </p>
      <p v-else-if="result.complete">
        Der Blockzeitraum ist beendet. Erfasst ist noch kein Abschlusswert mit derselben Testvorgabe.
      </p>
      <p v-else>
        Der festgelegte Block läuft. Ein vergleichbarer Test ab dem eingetragenen Datum ermöglicht die Prüfung.
      </p>
      <p v-if="result.complete && !result.targetMet">
        Der erfasste Trainingsreiz blieb unter dem geplanten Umfang. Prüfe ausgelassene Einheiten, Ersatzübungen und fehlende Aufzeichnungen.
      </p>
      <p v-if="result.after && result.targetMet && result.result === 'within'">
        Der geplante Umfang wurde erreicht und die Referenzleistung blieb innerhalb der Vergleichsgrenze. Prüfe die aufgezeichnete Intensität und Erholung, bevor du den nächsten Reiz festlegst.
      </p>
      <p v-if="related?.mainStable && related.improved">
        Die verknüpfte Teilfähigkeit hat sich von {{ number(related.first.value) }} auf {{ number(related.last.value) }} verändert.
        Das Hauptziel blieb im selben Zeitraum innerhalb seiner Vergleichsgrenze. Prüfe anhand der Versuchsdaten, in welcher Phase die Zielbewegung scheitert.
      </p>
    </template>
  </details>
</template>

<script>
import { catalogueMovementOptions } from '../shared/muscleLoad';
import { blockReview, relatedReference } from '../shared/sportAnalysis';
import { goalMetric } from '../shared/performanceAnalysis';

export default {
  name: 'PerformanceBlockReview',
  props: {
    goal: { type: Object, required: true }, goals: { type: Array, required: true }, points: { type: Array, required: true },
    history: { type: Array, required: true }, catalog: { type: Array, required: true }
  },
  emits: ['update'],
  data() {
    return { shown: '', draft: { baselineId: '', focus: '', from: '', to: '', target: null, observation: '', change: '', relatedId: '', zone: null, maxReserve: null, ...this.goal.review } };
  },
  computed: {
    metric() { return goalMetric(this.goal); },
    otherGoals() { return this.goals.filter(goal => goal.id !== this.goal.id); },
    focuses() {
      const muscles = new Map(this.catalog.flatMap(profile => (profile.muscles ?? []).filter(muscle => muscle.level === 'primary')
        .map(muscle => ['muscle:' + muscle.id, muscle.name])));
      return [{ value: 'run', label: 'Laufzeit' }, { value: 'cycle', label: 'Rad- oder Ergometerzeit' },
        ...(this.goal.discipline === 'endurance' ? [{ value: 'endurance', label: 'Zeit in den Ausdauerübungen dieses Ziels' }] : []),
        ...this.catalog.filter(exercise => exercise.selectable !== false).map(exercise => ({ value: 'exercise:' + exercise.id, label: exercise.name })),
        ...catalogueMovementOptions(this.catalog),
        ...[...muscles].map(([value, name]) => ({ value, label: 'Sätze für ' + name }))];
    },
    minutes() { return ['run', 'cycle', 'endurance'].includes(this.draft.focus); },
    zoneEligible() { return this.minutes && this.goal.discipline === this.draft.focus && Boolean(this.goal.zones); },
    baselineValid() {
      const start = new Date(this.draft.from + 'T00:00:00').getTime();
      return this.points.some(point => point.id === this.draft.baselineId && point.date < start);
    },
    activeReview() { return this.shown === '' ? this.goal.review : this.goal.reviewHistory?.[Number(this.shown)]; },
    savedMinutes() { return ['run', 'cycle', 'endurance'].includes(this.activeReview?.focus); },
    valid() { return this.baselineValid && !!this.draft.focus && this.draft.to > this.draft.from && this.draft.target > 0
      && !!this.draft.observation && !!this.draft.change; },
    outcomeText() {
      if (this.result?.result === 'within') return 'Die Differenz liegt innerhalb deiner Vergleichsgrenze.';
      if (this.result?.result === 'improved') return 'Der spätere Messwert liegt jenseits der Vergleichsgrenze in Zielrichtung.';
      if (this.result?.result === 'declined') return 'Der spätere Messwert liegt jenseits der Vergleichsgrenze entgegen der Zielrichtung.';
      if (this.metric.direction === 0) return 'Die Messgröße dient der Beobachtung.';
      return 'Für eine Bewertung der Differenz fehlt die persönliche Vergleichsgrenze.';
    },
    result() { return blockReview({ ...this.goal, review: this.activeReview }, this.history, this.catalog); },
    related() { return relatedReference(this.goal, this.otherGoals.find(goal => goal.id === this.activeReview?.relatedId), this.result); }
  },
  methods: {
    number(value) { return value.toLocaleString('de-DE', { maximumFractionDigits: 2 }); },
    dateLabel(value) { return new Date(value).toLocaleDateString('de-DE'); },
    save() {
      if (!this.valid) return;
      this.shown = '';
      const zone = this.zoneEligible ? this.draft.zone : null;
      this.$emit('update', {
        ...this.draft, followUpId: null, exerciseIds: this.draft.focus === this.goal.discipline ? this.goal.exerciseIds ?? [] : [], zone, zoneSettings: zone != null ? this.goal.zones : null,
        maxReserve: !this.minutes && Number.isFinite(this.draft.maxReserve) ? this.draft.maxReserve : null
      });
    }
  }
};
</script>
