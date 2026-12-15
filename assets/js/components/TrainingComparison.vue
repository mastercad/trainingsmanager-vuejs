<template>
  <section
    class="tm-card tm-training-comparison"
    aria-label="Trainingsvergleich nach Bewegungsmuster"
  >
    <h2>Training über Übungswechsel hinweg</h2>
    <details :open="!compact">
      <summary>{{ compact ? 'Geplante Einheiten und Bewegungen ansehen' : 'Wochenvergleich im Detail' }}</summary>
      <p v-if="compact">
        Die geplanten Sätze zeigen, was ansteht. Ein Vergleich deiner Ausführung ist nach dem Erfassen der ersten Einheit möglich.
      </p>
      <label v-if="!fixedProgram && availablePrograms.length">Kalenderplan für den Wochenvergleich
        <select v-model="selectedProgramId">
          <option :value="null">Ohne Kalenderplan</option>
          <option
            v-for="option in availablePrograms"
            :key="option.id"
            :value="option.id"
          >{{ option.name }}</option>
        </select>
      </label>
      <p v-if="program && !program.block">
        Wiederkehrende Termine werden ab der ersten gespeicherten Kalenderversion berücksichtigt. Für die Zeit davor sind nur zugeordnete Tagebucheinträge sichtbar.
      </p>
      <template v-if="report.groups.length || program">
        <label v-if="report.groups.length">Trainingsbereich
          <select v-model="selected">
            <option value="">Alle Trainingsbereiche</option>
            <optgroup label="Im Plan oder Tagebuch">
              <option
                v-for="group in report.groups"
                :key="group.key"
                :value="group.key"
              >{{ group.label }}</option>
            </optgroup>
            <optgroup
              v-if="report.otherGroups.length"
              label="Weitere Bereiche im Übungskatalog"
            >
              <option
                v-for="group in report.otherGroups"
                :key="group.key"
                :value="group.key"
              >{{ group.label }}</option>
            </optgroup>
          </select>
        </label>
        <h3>Erfasster Umfang und Zielerfüllung</h3>
        <ol class="tm-comparison-weeks">
          <li
            v-for="week in series"
            :key="week.start"
          >
            <strong>{{ dateLabel(week.start) }}<template v-if="week.current"> · laufende Woche</template></strong>
            <template v-if="program && week.occurrences.length">
              <p>{{ week.occurrences.length }} Einheiten geplant · {{ calendarSummary(week.occurrences) }}</p>
              <p>
                {{ selected ? 'Kalender-Soll für diesen Bereich' : 'Kalender-Soll' }} · {{ scheduledCount(week) }} Sätze oder Durchgänge
              </p>
              <details>
                <summary>Termine dieser Woche</summary>
                <ul>
                  <li
                    v-for="occurrence in week.occurrences"
                    :key="occurrence.date + ':' + occurrence.unit.id"
                  >
                    {{ dateLabel(occurrence.date + 'T12:00:00') }} · {{ occurrence.unit.name }} · {{ statusLabels[occurrence.status] }}
                  </li>
                </ul>
              </details>
            </template>
            <div v-if="week.value">
              <meter
                min="0"
                :max="maximum"
                :value="chartValue(week)"
                :aria-label="(selected === 'cardio' ? 'Ausdauerzeit in Sekunden ab ' : 'Erfasste Sätze oder Durchgänge ab ') + dateLabel(week.start)"
              />
              <p v-if="program">
                {{ week.value.performed }} im Tagebuch erfasst · {{ week.value.targetMet }} mit erreichtem Übungssoll
              </p>
              <p v-else>
                {{ week.value.performed }} von {{ week.value.planned }} erfasst · {{ week.value.targetMet }} mit erreichtem Übungssoll
              </p>
              <p v-if="week.value.timed">
                {{ duration(week.value.seconds) }} gemessene Übungszeit
              </p>
              <p v-if="week.value.effort.size">
                Erfasste Anstrengung · {{ effortText(week.value) }}.
              </p>
              <p v-if="week.value.performed > effortCount(week.value)">
                Anstrengung ohne Angabe bei {{ week.value.performed - effortCount(week.value) }} Sätzen oder Durchgängen.
              </p>
              <p v-if="week.value.exercises.size">
                {{ [...week.value.exercises].join(' · ') }}
              </p>
            </div>
            <p v-else>
              {{ week.observed ? 'Kein Eintrag für diesen Trainingsbereich.' : 'Keine Einheit im Tagebuch erfasst.' }}
            </p>
          </li>
        </ol>
        <p v-if="program">
          Das Kalender-Soll enthält alle gespeicherten Termine des ausgewählten Plans. „Ausgelassen im Tagebuch“ bedeutet, dass für einen vergangenen Termin kein Ergebnis zugeordnet ist. <template v-if="fixedProgram">
            Die Tagebuchwerte beziehen sich auf diesen Plan.
          </template>
          <template v-else>
            Die Tagebuchwerte enthalten auch frei absolvierte Einheiten.
          </template>
        </p>
        <p v-else>
          Das Soll bezieht sich auf die Vorgaben der gestarteten Einheiten.
        </p>
        <template v-if="missed.length">
          <h3>Wiederholt eingeplante, offene Bewegungsmuster</h3>
          <ul>
            <li
              v-for="group in missed"
              :key="group.key"
            >
              {{ group.label }} · kein Satz erfasst bei {{ group.planned }} vorgesehenen Sätzen in {{ group.plannedWeeks }} Wochen.
            </li>
          </ul>
          <p>Prüfe, ob du das Bewegungsmuster bewusst ersetzt hast oder ob es in deinen nächsten Trainingsblock gehört.</p>
        </template>
        <details v-if="report.distribution.length">
          <summary>Bewegungsmuster in den letzten vier Wochen</summary>
          <p>Vergleiche, welche Bewegungsmuster im {{ program ? 'Kalenderplan' : 'Plan der gestarteten Einheiten' }} vorkamen und welche du tatsächlich ausgeführt hast.</p>
          <ul>
            <li
              v-for="group in report.distribution"
              :key="group.key"
            >
              {{ group.label }} · {{ group.performed }} erfasst · {{ group.planned }} geplant
            </li>
          </ul>
        </details>
        <details v-if="series.some(week => week.muscles.size)">
          <summary>Sätze nach primär zugeordneten Muskeln</summary>
          <p>Eine Übung kann mehrere primär zugeordnete Muskeln haben. Ein Satz kann deshalb bei mehreren Muskeln erscheinen.</p>
          <div
            v-for="week in series.filter(week => week.muscles.size)"
            :key="week.start"
          >
            <h4>Woche ab {{ dateLabel(week.start) }}</h4>
            <ul>
              <li
                v-for="[id, muscle] in week.muscles"
                :key="id"
              >
                {{ muscle.name }} · {{ muscle.sets }} zugeordnete Sätze
                <template v-if="muscle.reserve.size">
                  · geschätzte Reserve {{ reserveText(muscle) }}
                </template>
              </li>
            </ul>
          </div>
        </details>
      </template>
      <p v-else>
        Für diese Auswertung fehlen Einträge mit zuordenbaren Übungen.
      </p>
      <p v-if="report.coverage.recorded">
        Datenabdeckung · Bewegungsmuster für {{ report.coverage.movement }} von {{ report.coverage.recorded }} erfassten Sätzen oder Durchgängen.
        <template v-if="report.coverage.strength">
          Primärmuskeln für {{ report.coverage.muscles }} von {{ report.coverage.strength }} erfassten Kraftsätzen. Die Muskelzuordnung stammt aus dem aktuellen Katalog.
        </template>
      </p>
      <p v-if="unclassified">
        {{ unclassified }} erfasste Sätze oder Durchgänge ohne passende Zuordnung.
      </p>
    </details>
  </section>
</template>

<script>
import { combinedComparison, comparisonWeeks } from '../shared/trainingComparison';
import { occurrenceStatusLabels } from '../shared/trainingBlocks';

export default {
  name: 'TrainingComparison',
  props: {
    history: { type: Array, required: true },
    catalog: { type: Array, required: true },
    now: { type: Number, required: true },
    compact: { type: Boolean, default: false },
    fixedProgram: { type: Object, default: null },
    programs: { type: Array, default: () => [] },
    activeProgram: { type: Object, default: null },
    calendarVersions: { type: Array, default: () => [] }
  },
  data() { return { choice: null, programChoice: undefined, statusLabels: occurrenceStatusLabels }; },
  computed: {
    availablePrograms() {
      const current = new Map(this.programs.filter(program => !program.archived).map(program => [program.id, program]));
      for (const version of this.calendarVersions) {
        if (version.programId && !current.has(version.programId)) {
          current.set(version.programId, { id: version.programId, name: version.programName, units: [] });
        }
      }
      if (this.activeProgram) {
        current.delete(this.activeProgram.id);
        return [this.activeProgram, ...current.values()];
      }
      return [...current.values()];
    },
    selectedProgramId: {
      get() {
        if (this.programChoice === null) return null;
        return this.availablePrograms.find(program => program.id === this.programChoice)?.id
          ?? this.activeProgram?.id ?? this.availablePrograms[0]?.id ?? null;
      },
      set(value) { this.programChoice = value; }
    },
    program() { return this.fixedProgram ?? this.availablePrograms.find(program => program.id === this.selectedProgramId); },
    report() { return comparisonWeeks(this.history, this.catalog, this.now, this.program, this.calendarVersions); },
    selected: {
      get() { return [...this.report.groups, ...this.report.otherGroups].find(group => group.key === this.choice)?.key ?? ''; },
      set(value) { this.choice = value; }
    },
    series() {
      return this.report.weeks.map((week, index) => ({
        ...week, current: index === this.report.weeks.length - 1, value: this.selected ? week.groups.get(this.selected) : combinedComparison(week.groups)
      }));
    },
    maximum() { return Math.max(1, ...this.series.map(this.chartValue)); },
    missed() { return this.report.distribution.filter(group => group.plannedWeeks >= 2 && group.performed === 0); },
    unclassified() { return this.report.weeks.reduce((sum, week) => sum + week.unclassified, 0); }
  },
  methods: {
    scheduledCount(week) {
      return this.selected ? week.scheduled.get(this.selected) ?? 0 : [...week.scheduled.values()].reduce((sum, count) => sum + count, 0);
    },
    calendarSummary(occurrences) {
      return Object.entries(this.statusLabels).flatMap(([status, label]) => {
        const count = occurrences.filter(occurrence => occurrence.status === status).length;
        return count ? count + ' ' + label.toLocaleLowerCase('de-DE') : [];
      }).join(' · ');
    },
    effortCount(value) { return [...value.effort.values()].reduce((sum, bucket) => sum + bucket.count, 0); },
    effortText(value) {
      return [...value.effort].sort(([a], [b]) => a - b).map(([rating, bucket]) =>
        rating + '/10 ' + (this.selected === 'cardio' ? this.duration(bucket.seconds) : bucket.count + ' Sätze')).join(' · ');
    },
    reserveText(muscle) {
      return [...muscle.reserve].sort(([a], [b]) => a - b).map(([reps, sets]) => reps + ' Wdh. bei ' + sets + ' Sätzen').join(', ');
    },
    chartValue(week) {
      return (this.selected === 'cardio' ? week.value?.seconds : week.value?.performed) ?? 0;
    },
    dateLabel(value) { return new Date(value).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }); },
    duration(seconds) {
      const minutes = Math.floor(seconds / 60);
      return (minutes ? minutes + ' min ' : '') + seconds % 60 + ' s';
    }
  }
};
</script>

<style scoped>
.tm-training-comparison h3 { margin-top: 1rem; }
.tm-comparison-weeks { padding: 0; list-style: none; }
.tm-comparison-weeks li { margin-bottom: 1rem; }
.tm-comparison-weeks p { margin: 0; }
meter { display: block; width: min(100%, 28rem); }
</style>
