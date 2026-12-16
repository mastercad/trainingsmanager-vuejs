<template>
  <section
    class="tm-card"
    aria-label="Dokumentierte Belastung"
  >
    <h2>Dokumentierte Belastung</h2>
    <p>Sieh pro Übung, was du absolviert hast und wie du die Belastung selbst eingeschätzt hast.</p>
    <details @toggle="openReport">
      <summary>Belastung und Belege ansehen</summary>
      <p
        v-if="loading"
        role="status"
      >
        Belastungsdaten werden geladen.
      </p>
      <div
        v-else-if="error"
        role="alert"
      >
        <p>Die Belastungsdaten konnten nicht geladen werden.</p>
        <button
          type="button"
          class="tm-button"
          @click="load"
        >
          Erneut laden
        </button>
      </div>
      <p v-else-if="report && !report.activities.length">
        Im Trainingstagebuch sind noch keine Messungen oder Rückmeldungen zu einzelnen Übungen erfasst.
      </p>
      <div v-else-if="activity">
        <label>Übung
          <select v-model="exerciseId">
            <option
              v-for="item in report.activities"
              :key="item.exerciseId"
              :value="item.exerciseId"
            >{{ item.name }}</option>
          </select>
        </label>
        <section
          v-if="fitness"
          aria-label="Leistung aus deinem Training"
        >
          <h3>Was du zuletzt im Training geleistet hast</h3>
          <template v-if="fitness.capacity">
            <h4>{{ capacityHeadings[fitness.capacity.status] }}</h4>
            <p v-if="fitness.capacity.completed && fitness.capacity.units >= 2">
              In {{ fitness.capacity.units }} Einheiten der letzten zwei Wochen hast du {{ capacityDose(fitness.capacity) }} absolviert.
              <template v-if="fitness.capacity.pausesKnown && fitness.capacity.pauses">
                Die erfassten Pausen lagen bei {{ rangeText(fitness.capacity.pauses, 's') }}.
              </template>
            </p>
            <p v-if="fitness.capacity.intensity.length">
              <template
                v-for="(reading, index) in fitness.capacity.intensity"
                :key="reading.key"
              >
                <template v-if="index">
                  ·
                </template>
                {{ metricLabels[reading.key] }} {{ rangeText(reading.values, units[reading.key]) }}
              </template>
            </p>
            <p v-if="fitness.capacity.status === 'sustained'">
              Bei dieser Belastungsfolge lagen die Schlusswerte für {{ metricLabels[fitness.capacity.key] }} im Bereich der früheren Abschnitte.
              Der Schlussbereich lag bei {{ rangeText(fitness.capacity.last, units[fitness.capacity.key]) }}.
            </p>
            <p v-else-if="fitness.capacity.status === 'lateDrop'">
              Bei dieser Belastungsfolge lag {{ metricLabels[fitness.capacity.key] }} am Ende wiederholt unter dem Bereich der früheren Abschnitte.
              Belegt ist die Wiederholung der Aufgabe. Die Leistung der ersten Abschnitte wurde bis zum Schluss nicht gehalten.
            </p>
            <p v-else-if="fitness.capacity.status === 'varied'">
              Die Schlussabschnitte fallen unterschiedlich aus. Die Daten ergeben keine einheitliche Aussage darüber, welche Leistung du bis zum Schluss halten kannst.
            </p>
            <p v-else-if="fitness.capacity.status === 'single'">
              Für einen wiederholbaren Leistungsbefund fehlt eine zweite passende abgeschlossene Einheit.
            </p>
            <p v-else-if="!fitness.capacity.pausesKnown">
              Die Wiederholung ist dokumentiert. Wie gut du die Aufgabe bei gleich kurzen Pausen schaffst, bleibt offen.
            </p>
            <details>
              <summary>Einheiten zu diesem Befund öffnen</summary>
              <ul>
                <li
                  v-for="(entry, entryIndex) in fitness.capacity.entries"
                  :key="entryIndex"
                >
                  <button
                    type="button"
                    class="tm-link"
                    @click="openObservation(entry)"
                  >
                    {{ dateAndTime(entry.at) }} · {{ entry.sessionName }}
                  </button>
                </li>
              </ul>
            </details>
          </template>
          <p v-else-if="fitness.latest">
            Die letzte aufgezeichnete Leistung liegt außerhalb der letzten zwei Wochen.
          </p>
          <p v-if="fitness.latest">
            {{ date(fitness.latest.at) }} · {{ workloadText(fitness.latest.metrics) }}
          </p>
          <p v-else>
            Einzelne Messwerte sind erfasst. Für einen Leistungsvergleich fehlen Angaben zur ausgeführten Belastung.
          </p>
          <p v-if="fitness.latest && !fitness.comparable.length">
            Für diese Leistung fehlt ein vergleichbarer früherer Eintrag mit dokumentierter Ausführung und passendem Belastungsumfang.
          </p>
          <template v-else-if="fitness.comparable.length">
            <h4>Vergleich mit deinem bisherigen Training</h4>
            <p><strong>{{ changes[fitness.comparable[0].change] }}</strong> {{ basisLabels[fitness.comparable[0].basis] }}</p>
            <p>{{ date(fitness.comparable[0].at) }} · {{ workloadText(fitness.comparable[0].metrics) }}</p>
            <details>
              <summary>Vergleichbare und weitere Trainingseinträge</summary>
              <ul>
                <li
                  v-for="(entry, index) in fitnessHistory"
                  :key="index"
                >
                  {{ date(entry.at) }} · {{ workloadText(entry.metrics) }}
                  · {{ entry.basis ? basisLabels[entry.basis] : 'Andere oder unvollständig erfasste Bedingungen' }}
                </li>
              </ul>
            </details>
          </template>
          <template v-if="fitness.latest?.sequence.pauses.length || fitness.latest?.sequence.missingPauses">
            <h4>Belastungsfolge der letzten Einheit</h4>
            <p v-if="fitness.latest.sequence.pauses.length">
              Erfasste Pausen {{ spanFrom(fitness.latest.sequence.pauses, 's') }}.
            </p>
            <p v-if="fitness.latest.sequence.missingPauses">
              Für {{ fitness.latest.sequence.missingPauses }} Pausen fehlt die tatsächliche Dauer.
            </p>
            <p v-if="fitness.latest.sequence.finish">
              {{ metricLabels[fitness.latest.sequence.finish.key] }}
              in den letzten zwei Abschnitten {{ rangeText(fitness.latest.sequence.finish.last, units[fitness.latest.sequence.finish.key]) }},
              davor {{ rangeText(fitness.latest.sequence.finish.earlier, units[fitness.latest.sequence.finish.key]) }}.
            </p>
          </template>
          <article
            v-for="(evidence, index) in fitness.recurring.evidence"
            :key="index"
          >
            <h4>Vergleich zweier Trainingswochen</h4>
            <p>{{ basisLabels[evidence.basis] }}</p>
            <p>{{ evidence.recentUnits }} Einheiten der letzten sieben Tage und {{ evidence.priorUnits }} Einheiten der sieben Tage davor.</p>
            <p v-if="evidence.recentUnits < 2 || evidence.priorUnits < 2">
              Die Werte beschreiben die gemessenen Einheiten. Für eine wiederholte Beobachtung fehlen vergleichbare Einheiten.
            </p>
            <p v-if="!evidence.pausesKnown">
              Die tatsächlichen Pausen sind nicht für alle Abschnitte erfasst.
            </p>
            <p v-else-if="evidence.recordedPauses.length">
              Erfasste Pausen in den aktuellen Einheiten {{ spanFrom(evidence.recordedPauses, 's') }}.
            </p>
            <p v-if="evidence.recurringFinishUnits">
              In {{ evidence.recurringFinishUnits }} der aktuellen Einheiten lagen die Werte der letzten zwei Abschnitte im Bereich der früheren Abschnitte.
            </p>
            <ul v-if="evidence.readings.length">
              <li
                v-for="(reading, readingIndex) in evidence.readings"
                :key="readingIndex"
              >
                {{ metricLabels[reading.key] }}<template v-if="reading.set">
                  in Satz {{ reading.set }}
                </template>
                · aktuell {{ rangeText(reading.current, units[reading.key]) }}
                · davor {{ rangeText(reading.previous, units[reading.key]) }}.
                <template v-if="evidence.recentUnits >= 2 && evidence.priorUnits >= 2">
                  {{ rangeLabels[reading.direction] }}
                </template>
              </li>
            </ul>
            <details>
              <summary>Zugrunde liegende Trainingseinträge</summary>
              <ul>
                <li
                  v-for="(entry, entryIndex) in [...evidence.recentEntries, ...evidence.priorEntries]"
                  :key="entryIndex"
                >
                  <button
                    type="button"
                    class="tm-link"
                    @click="openObservation(entry)"
                  >
                    {{ dateAndTime(entry.at) }} · {{ entry.sessionName }}
                  </button>
                </li>
              </ul>
            </details>
          </article>
          <template v-if="fitness.recurring.pairs.length">
            <p>
              {{ fitness.recurring.matchedRecent }} Einträge aus den letzten sieben Tagen und {{ fitness.recurring.matchedPrior }} aus den sieben Tagen davor gehen in diese Vergleiche ein.
              <template v-if="fitness.recurring.unmatchedRecent || fitness.recurring.unmatchedPrior">
                Ohne passendes Gegenstück bleiben {{ fitness.recurring.unmatchedRecent }} aktuelle und {{ fitness.recurring.unmatchedPrior }} frühere Einträge. Ihr Umfang zählt in der Wochenbilanz.
              </template>
            </p>
            <details>
              <summary>{{ fitness.recurring.pairs.length }} Vergleichspaare ansehen</summary>
              <ul>
                <li
                  v-for="(pair, index) in fitness.recurring.pairs"
                  :key="index"
                >
                  {{ dateAndTime(pair.from) }} → {{ dateAndTime(pair.to) }} · {{ changes[pair.change] }} {{ basisLabels[pair.basis] }}
                </li>
              </ul>
            </details>
          </template>
          <p>Letzte sieben Tage · {{ periodText(fitness.recent) }}. Sieben Tage davor · {{ periodText(fitness.preceding) }}.</p>
        </section>
        <h3>Letzte gemessene Belastung</h3>
        <template v-if="activity.latestMeasured">
          <p>{{ date(activity.latestMeasured.at) }} · {{ dose(activity.latestMeasured) }} · {{ response(activity.latestMeasured) }}</p>
          <p v-if="activity.latestMeasured.mixedResponses || activity.latestMeasured.response === 'difficult' || activity.latestMeasured.response === 'uncertain'">
            Öffne den Eintrag unten, um den betreffenden Satz und seine Ausführung zu prüfen. Aus der Rückmeldung allein geht die Ursache nicht hervor.
          </p>
          <p v-if="activity.comparableObservations.length">
            Frühere Einträge mit denselben Messwerten und eingetragenen Bedingungen
          </p>
          <ul v-if="activity.comparableObservations.length">
            <li
              v-for="(observation, index) in activity.comparableObservations"
              :key="index"
            >
              {{ date(observation.at) }} · {{ response(observation) }}
            </li>
          </ul>
          <p v-else>
            Für einen Vergleich fehlen Wiederholungen mit derselben vollständig erfassten Belastung und dokumentierter Ausführung.
          </p>
        </template>
        <p v-else>
          Für diese Übung liegt eine Rückmeldung vor. Die ausgeführte Belastung wurde noch nicht erfasst.
        </p>
        <h3>Was hat sich in der Leistung verändert?</h3>
        <p v-if="!references.length">
          Für diese Übung ist kein Referenztest zugeordnet. Im Bereich „Trainingsziele und Leistung“ kannst du eine Übung einem Test zuordnen und festlegen, was du vergleichen willst.
        </p>
        <article
          v-for="reference in references"
          :key="reference.goal.id"
        >
          <h4>{{ reference.goal.name }}</h4>
          <p>{{ reference.metric.label }} · {{ reference.analysis.count }} vergleichbare Messtage</p>
          <p v-if="reference.analysis.trend === 'waiting'">
            Für eine Aussage zur Entwicklung fehlen vergleichbare Messungen.
            <template v-if="reference.analysis.comparisonMissing.length">
              Beim letzten Test fehlen {{ reference.analysis.comparisonMissing.join(', ') }}.
            </template>
            <template v-else>
              Die Auswertung braucht mindestens sechs vergleichbare Messtage über mindestens drei Wochen.
            </template>
          </p>
          <p v-else>
            {{ trendLabel(reference.analysis.trend) }}
            Gemessener Unterschied {{ number(reference.analysis.delta) }} {{ reference.metric.unit }}.
            <template v-if="reference.analysis.trend !== 'context'">
              Vergleichsgrenze {{ number(reference.analysis.tolerance) }} {{ reference.metric.unit }}.
            </template>
          </p>
          <p v-if="reference.analysis.effort">
            Gemeldete Anstrengung an den ersten und letzten drei vergleichbaren Messtagen
            {{ number(reference.analysis.effort.first) }} → {{ number(reference.analysis.effort.last) }} von 10.
          </p>
          <details v-if="reference.analysis.points.length">
            <summary>Messwerte und Testvorgabe ansehen</summary>
            <p>Aktuelle Testvorgabe · {{ reference.goal.protocol }}</p>
            <ul>
              <li
                v-for="point in reference.analysis.points"
                :key="point.id"
              >
                {{ date(point.date) }} · {{ number(point.value) }} {{ reference.metric.unit }}
                · {{ reference.included.has(point.id) ? 'Im aktuellen Vergleich' : 'Außerhalb des aktuellen Vergleichs' }}
                · Protokollversion {{ point.protocolVersion ?? 1 }}
                <template v-if="point.conditions">
                  · {{ point.conditions }}
                </template>
                <template v-if="point.variant">
                  · {{ point.variant }}
                </template>
              </li>
            </ul>
          </details>
        </article>
        <h3>Einträge im Trainingstagebuch</h3>
        <details
          v-for="(observation, index) in activity.observations"
          :id="'training-observation-' + index"
          :key="index"
        >
          <summary>{{ date(observation.at) }} · {{ observation.sessionName }} · {{ dose(observation) }}</summary>
          <p v-if="observation.planName">
            Trainingsplan {{ observation.planName }}
          </p>
          <p>{{ response(observation) }}</p>
          <p v-if="observation.practiceNote === 'unsure'">
            Bei dieser Übung wurde Unsicherheit gemeldet.
          </p>
          <ul v-if="observation.sets.length">
            <li
              v-for="(set, setIndex) in observation.sets"
              :key="setIndex"
            >
              {{ setText(set) }}
            </li>
          </ul>
        </details>
      </div>
    </details>
  </section>
</template>

<script>
import workspace from '../controllers/trainingWorkspace';
import { goalAnalysis, goalMetric } from '../shared/performanceAnalysis';
import { workoutFitness } from '../shared/workoutFitness';
import { loadEvidenceLabel } from '../shared/loadEvidenceLabels';

const formatDateAndTime = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
const formatDate = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium' });

const formatNumber = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
const trends = {
  stable: 'Die Messwerte liegen innerhalb der Vergleichsgrenze.',
  improving: 'Die gemessene Leistung hat sich verbessert.',
  declining: 'Die gemessene Leistung ist gesunken.',
  context: 'Der Unterschied ist messbar. Für eine Bewertung fehlt eine Änderungsgrenze oder eine festgelegte Zielrichtung.',
};

const basisLabels = {
  loadAtReps: 'Gleiche Satzfolge, Wiederholungen und Wiederholungsreserve',
  repsAtLoad: 'Gleiche Last je Satz und Wiederholungsreserve',
  loadAtRecordedReps: 'Gleiche Wiederholungsfolge. Die Wiederholungsreserve fehlt oder unterscheidet sich.',
  repsAtRecordedLoad: 'Gleiche Zusatzlast je Satz. Die Wiederholungsreserve fehlt oder unterscheidet sich.',
  repeatedStrengthDose: 'Gleiche Last und Wiederholungen. Die Wiederholungsreserve ist nicht ausreichend vergleichbar.',
  paceAndPulse: 'Gleiche Distanzen je Abschnitt. Tempo und Puls gemeinsam betrachten.',
  beltSpeedAtDuration: 'Gleiche Abschnittsdauer und Steigung. Das Tempo stammt aus der aufgezeichneten Laufbandeinstellung.',
  deviceSpeedAtDuration: 'Gleiche Abschnittsdauer und aufgezeichnete Geräteeinstellungen. Die Geschwindigkeit stammt von derselben Geräteangabe.',
  powerAtDuration: 'Gleiche Abschnittsdauer. Leistung und vorhandene Pulsdaten gemeinsam betrachten.',
  paceAtDistance: 'Gleiche Distanzen je Abschnitt. Für den Pulsvergleich fehlen Werte.',
  repeatedTimedDose: 'Gleiche dokumentierte Dauer und Strecke je Abschnitt',
};

const changes = {
  higherLoad: 'Du hast in mindestens einem Satz mehr Zusatzlast bewegt.',
  lowerLoad: 'Du hast in mindestens einem Satz weniger Zusatzlast bewegt.',
  variedLoad: 'Die Last ist zwischen den Sätzen unterschiedlich gewichtet.',
  sameLoad: 'Die Zusatzlast je Satz war gleich.',
  moreReps: 'Du hast bei gleicher Last insgesamt mehr Wiederholungen erfasst.',
  fewerReps: 'Du hast bei gleicher Last insgesamt weniger Wiederholungen erfasst.',
  sameReps: 'Die Gesamtzahl der Wiederholungen war gleich.',
  lowerPulse: 'Der gemessene Puls war bei gleichem oder höherem Tempo niedriger.',
  higherPulse: 'Der gemessene Puls war bei gleichem oder niedrigerem Tempo höher.',
  fasterSamePulse: 'Du warst bei gleichem gemeldeten Puls schneller.',
  slowerSamePulse: 'Du warst bei gleichem gemeldeten Puls langsamer.',
  jointReading: 'Die Messwerte geben keinen eindeutigen Hinweis auf eine veränderte Beanspruchung.',
  higherBeltSpeed: 'Du hast eine höhere Laufbandgeschwindigkeit bei gleicher Dauer und Steigung aufgezeichnet.',
  lowerBeltSpeed: 'Du hast eine niedrigere Laufbandgeschwindigkeit bei gleicher Dauer und Steigung aufgezeichnet.',
  sameBeltSpeed: 'Die eingestellte mittlere Laufbandgeschwindigkeit war gleich.',
  higherDeviceSpeed: 'Du hast über dieselbe Dauer eine höhere Geschwindigkeit am Gerät erfasst.',
  lowerDeviceSpeed: 'Du hast über dieselbe Dauer eine niedrigere Geschwindigkeit am Gerät erfasst.',
  sameDeviceSpeed: 'Die am Gerät erfasste Geschwindigkeit war gleich.',
  higherPower: 'Du hast im Mittel mehr Leistung gehalten.',
  lowerPower: 'Du hast im Mittel weniger Leistung gehalten.',
  samePower: 'Die mittlere aufgezeichnete Leistung war gleich.',
  faster: 'Du warst auf der erfassten Distanz schneller.',
  slower: 'Du warst auf der erfassten Distanz langsamer.',
  sameSpeed: 'Das Durchschnittstempo war gleich.',
  doseOnly: 'Die aufgezeichnete Belastung war gleich.',
};

const metricLabels = {
  speed: 'Tempo', beltSpeed: 'Laufbandeinstellung', deviceSpeed: 'Geschwindigkeit laut Gerät', pulse: 'Mittlerer Puls', power: 'Leistung',
  effort: 'Anstrengung', reps: 'Wiederholungen', load: 'Zusatzlast', seconds: 'Dauer'
};
const units = { speed: 'km/h', beltSpeed: 'km/h', deviceSpeed: 'km/h', pulse: 'bpm', power: 'W', effort: 'von 10', reps: 'Wdh.', load: 'kg', seconds: 's' };
const rangeLabels = {
  above: 'Die aktuellen Werte liegen über dem bisherigen beobachteten Bereich.',
  below: 'Die aktuellen Werte liegen unter dem bisherigen beobachteten Bereich.',
  overlap: 'Die beobachteten Bereiche überschneiden sich.',
};

const capacityHeadings = {
  sustained: 'Wiederholte Belastung mit Schlusswerten im bisherigen Bereich',
  lateDrop: 'Wiederholte Belastung mit Leistungsabfall am Ende',
  varied: 'Wiederholte Belastung mit wechselnder Schlussleistung',
  repeated: 'Wiederholt absolvierte Belastung',
  single: 'Ein einzelner aktueller Belastungsnachweis',
};

export default {
  props: {
    goals: { type: Array, default: () => [] },
    history: { type: Array, default: () => [] },
    now: { type: Number, required: true },
    revision: { type: Number, default: 0 },
  },
  data: () => ({ capacityHeadings, basisLabels, changes, metricLabels, units, rangeLabels, report: null, exerciseId: '', loading: false, error: false, open: false, requestId: 0 }),
  computed: {
    activity() { return this.report?.activities.find(item => item.exerciseId === this.exerciseId); },
    fitness() { return workoutFitness(this.activity, this.now); },
    fitnessHistory() {
      const byObservation = new Map(this.fitness.comparable.map(entry => [entry.observation, entry.basis]));
      return this.fitness.sessions.slice(1).map(entry => ({ ...entry, basis: byObservation.get(entry.observation) }));
    },
    references() {
      if (!this.exerciseId) return [];
      return this.goals.filter(goal => goal.exerciseIds?.includes(this.exerciseId)).map(goal => {
        const analysis = goalAnalysis(goal, { now: this.now, history: this.history });
        return { goal, analysis, metric: goalMetric(goal), included: new Set(analysis.comparisonPoints.map(point => point.id)) };
      });
    },
  },
  watch: {
    revision() {
      this.requestId++;
      this.report = null;
      this.loading = false;
      this.error = false;
      if (this.open) this.load();
    },
  },
  methods: {
    openReport(event) {
      this.open = event.currentTarget.open;
      if (this.open && !this.report && !this.error) this.load();
    },
    async load() {
      if (this.loading) return;
      const requestId = ++this.requestId;
      this.loading = true;
      this.error = false;
      try {
        const { data } = await workspace.loadEvidence();
        if (requestId !== this.requestId) return;
        this.report = data;
        if (!data.activities.some(activity => activity.exerciseId === this.exerciseId)) {
          this.exerciseId = data.activities[0]?.exerciseId ?? '';
        }
      } catch {
        if (requestId === this.requestId) this.error = true;
      } finally {
        if (requestId === this.requestId) this.loading = false;
      }
    },
    trendLabel(trend) { return trends[trend]; },
    number(value) { return formatNumber.format(value); },
    workloadText(metrics) {
      if (metrics.type === 'strength') {
        return metrics.sets + ' Sätze · ' + metrics.reps + ' Wiederholungen gesamt · Last je Satz '
          + metrics.loads.map(this.number).join(' / ') + ' kg'
          + (metrics.loadLabels?.length ? ' (' + metrics.loadLabels.join(' / ') + ')' : '')
          + (metrics.reserve ? ' · Reserve je Satz ' + metrics.reserve.join(' / ') : '');
      }
      return [
        metrics.sets + ' Abschnitte · ' + this.number(metrics.seconds / 60) + ' min',
        metrics.metres === null ? null : this.number(metrics.metres / 1000) + ' km',
        metrics.speed === null ? null : this.number(metrics.speed) + ' km/h',
        metrics.pulse === null ? null : this.number(metrics.pulse) + ' bpm',
        metrics.beltSpeed === null ? null : this.number(metrics.beltSpeed) + ' km/h laut Laufbandeinstellung',
        metrics.deviceSpeed === null ? null : this.number(metrics.deviceSpeed) + ' km/h laut Geräteangabe',
        metrics.effort === null ? null : 'Anstrengung ' + this.number(metrics.effort) + '/10',
        metrics.power === null ? null : this.number(metrics.power) + ' W',
        metrics.ascent === null ? null : this.number(metrics.ascent) + ' Höhenmeter',
      ].filter(Boolean).join(' · ');
    },
    periodText(period) {
      return [
        period.sessions + (period.sessions === 1 ? ' Einheit' : ' Einheiten'),
        period.sets + (period.sets === 1 ? ' Satz oder Durchgang' : ' Sätze oder Durchgänge'),
        period.seconds === null ? null : this.number(period.seconds / 60) + ' min erfasst',
        period.metres === null ? null : this.number(period.metres / 1000) + ' km erfasst',
      ].filter(Boolean).join(' · ');
    },
    capacityDose(capacity) {
      return [
        capacity.repetitions ? capacity.sets + (capacity.sets === 1 ? ' Satz' : ' Sätze')
          : capacity.sets + (capacity.sets === 1 ? ' Abschnitt' : ' Abschnitte'),
        capacity.seconds ? this.rangeText({ min: capacity.seconds.min / 60, max: capacity.seconds.max / 60 }, 'min') + ' Belastungsdauer' : null,
        capacity.metres ? this.rangeText({ min: capacity.metres.min / 1000, max: capacity.metres.max / 1000 }, 'km') : null,
        capacity.repetitions ? this.rangeText(capacity.repetitions, 'Wiederholungen gesamt') : null,
        capacity.loads ? 'Last je Satz ' + capacity.loads.map(this.number).join(' / ') + ' kg'
          + (capacity.loadLabels?.length ? ' (' + capacity.loadLabels.join(' / ') + ')' : '') : null,
      ].filter(Boolean).join(' · ');
    },
    rangeText(range, unit) {
      return (range.min === range.max ? this.number(range.min) : this.number(range.min) + ' bis ' + this.number(range.max)) + ' ' + unit;
    },
    spanFrom(values, unit) {
      return this.rangeText({ min: Math.min(...values), max: Math.max(...values) }, unit);
    },
    openObservation(observation) {
      const index = this.activity.observations.indexOf(observation);
      const details = document.getElementById('training-observation-' + index);
      if (!details) return;
      details.open = true;
      details.querySelector('summary')?.focus();
    },
    dateAndTime(value) { return formatDateAndTime.format(value); },
    date(value) { return formatDate.format(value); },
    dose(item) {
      return [
        item.recordedSets + ' von ' + item.plannedSets + ' Sätzen oder Durchgängen erfasst',
        item.seconds == null ? null : item.seconds + ' s erfasst',
        item.metres == null ? null : item.metres + ' m erfasst',
      ].filter(Boolean).join(' · ');
    },
    response(item) {
      const label = item.mixedResponses ? 'Unterschiedliche Rückmeldungen' : item.response && loadEvidenceLabel(item.response);
      return label
        ? item.responsesRecorded + ' von ' + item.recordedSets + ' erfassten Sätzen oder Durchgängen mit Rückmeldung · ' + label
        : 'Keine persönliche Rückmeldung zur Belastung erfasst';
    },
    setText(set) {
      return [
        set.repetitions == null ? null : set.repetitions + ' Wiederholungen',
        set.weight == null ? null : set.weight + ' kg',
        set.seconds == null ? null : set.seconds + ' s',
        set.metres == null ? null : set.metres + ' m',
        set.effort == null ? null : 'Anstrengung ' + set.effort + '/10',
        set.reserve == null ? null : set.reserve + ' Wiederholungen in Reserve',
        set.restBefore == null ? null : 'Pause davor ' + set.restBefore + ' s',
        set.heartRate == null ? null : set.heartRate + ' bpm',
        set.power == null ? null : set.power + ' W',
        set.ascent == null ? null : set.ascent + ' Höhenmeter',
        set.context,
        ...((set.treadmillPhases ?? []).map(phase =>
          'Ab ' + phase.at + ' s · ' + [phase.speed == null ? '' : phase.speed + ' km/h', phase.incline == null ? '' : phase.incline + ' % Steigung'].filter(Boolean).join(' · '))),
        set.response && loadEvidenceLabel(set.response),
      ].filter(Boolean).join(' · ');
    },
  },
};
</script>
