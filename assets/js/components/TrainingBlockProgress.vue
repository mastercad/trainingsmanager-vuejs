<template>
  <section
    class="tm-card tm-training-block"
    aria-label="Trainingsblock im Verlauf"
  >
    <h2>Trainingsblock im Verlauf</h2>
    <label>Block auswählen
      <select v-model="selectedId">
        <option
          v-for="program in programs"
          :key="program.id"
          :value="program.id"
        >{{ program.name }}{{ program.archived ? ' · archiviert' : '' }}</option>
      </select>
    </label>
    <p>Das bewegte Zusatzgewicht ist die Summe aus Gewicht × Wiederholungen. Übungen mit Körpergewicht zählen bei Sätzen und Wiederholungen mit.</p>
    <p>Bei Wiederholungen eines Termins zählt der neueste vollständige Versuch. Falls es nur Teilversuche gibt, zählt der neueste.</p>
    <article
      v-for="(week, index) in weeks"
      :key="week.start"
      class="tm-block-unit"
    >
      <h3>Woche {{ index + 1 }} · {{ dateLabel(week.start) }} bis {{ dateLabel(week.end) }}</h3>
      <p v-if="!week.sessions.length">
        Ruhewoche · Keine Einheiten geplant
      </p>
      <template v-else>
        <p>{{ week.completed }} von {{ week.sessions.length }} Einheiten abgeschlossen<span v-if="week.recorded > week.completed"> · {{ week.recorded - week.completed }} teilweise absolviert</span></p>
        <div class="tm-fields">
          <div>
            <h4>Geplant</h4>
            <p>{{ summary(week.scheduled) }}</p>
          </div>
          <div>
            <h4>Erfasst</h4>
            <p>{{ week.recorded ? summary(week.performed) : 'Noch keine Ergebnisse' }}</p>
          </div>
        </div>
        <training-block-occurrence
          v-for="session in week.sessions"
          :key="session.date + ':' + session.unit.id"
          :occurrence="session"
        />
      </template>
    </article>
    <section
      v-if="former.length"
      class="tm-block-unit"
      :aria-label="program.archived ? 'Archivierte Blocktermine' : 'Aufzeichnungen zu geänderten Terminen'"
    >
      <h3>{{ program.archived ? 'Archivierte Blocktermine' : 'Aufzeichnungen zu geänderten Terminen' }}</h3>
      <p v-if="!program.archived">
        Diese Einheiten bleiben mit ihren ursprünglichen Vorgaben sichtbar. Sie zählen getrennt von den Terminen des aktuellen Plans.
      </p>
      <training-block-occurrence
        v-for="session in former"
        :key="session.result.startedAt"
        :occurrence="session"
      />
    </section>
  </section>
</template>

<script>
import { blockReport, formerBlockOccurrences } from '../shared/trainingBlocks';
import TrainingBlockOccurrence from './TrainingBlockOccurrence.vue';

export default {
  name: 'TrainingBlockProgress',
  components: { TrainingBlockOccurrence },
  props: {
    programs: { type: Array, required: true },
    activeId: { type: String, default: null },
    initialId: { type: String, default: '' },
    history: { type: Array, required: true }
  },
  data() { return { selectedId: this.programs.find(program => program.id === this.initialId)?.id ??
      this.programs.find(program => program.id === this.activeId)?.id ?? this.programs[0]?.id }; },
  computed: {
    program() { return this.programs.find(program => program.id === this.selectedId) ?? this.programs[0]; },
    weeks() { return this.program ? blockReport(this.program, this.history) : []; },
    former() { return this.program ? formerBlockOccurrences(this.program, this.history, this.weeks) : []; }
  },
  methods: {
    format(value) { return value.toLocaleString('de-DE', { maximumFractionDigits: 2 }); },
    dateLabel(value) {
      return new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(value + 'T00:00:00Z'));
    },
    summary(totals) {
      const result = [totals.sets + (totals.sets === 1 ? ' Satz/Durchgang' : ' Sätze/Durchgänge')];
      if (totals.reps) result.push(totals.reps + ' Wiederholungen', this.format(totals.load) + ' kg bewegtes Zusatzgewicht');
      if (totals.duration) result.push(this.format(totals.duration) + ' s Bewegungszeit');
      if (totals.distance) result.push(this.format(totals.distance) + ' m');
      return result.join(' · ');
    }
  }
};
</script>
