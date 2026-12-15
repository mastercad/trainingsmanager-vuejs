<template>
  <div>
    <h3>Ausdauerprofil nach Testdauer und Bedingungen</h3>
    <ul v-if="profile.length">
      <li
        v-for="group in profileGroups"
        :key="group.name"
      >
        <strong>{{ group.name }}</strong>
        <ul>
          <li
            v-for="point in group.points"
            :key="point.key"
          >
            {{ duration(point.seconds) }} · {{ number(point.value) }} {{ distanceBased ? 'km/h' : 'W' }} · {{ dateLabel(point.date) }}
          </li>
        </ul>
      </li>
    </ul>
    <p v-else>
      Erfasse Referenztests mit Dauer und Strecke oder Leistung, um ein persönliches Profil aufzubauen.
    </p>
    <details v-if="sessions.length">
      <summary>Intervalle und Abschnitte aus dem Trainingstagebuch</summary>
      <label>Ausdauereinheit
        <select v-model="sessionId">
          <option value="">Letzte erfasste Einheit</option>
          <option
            v-for="entry in sessions"
            :key="entry.id"
            :value="entry.id"
          >{{ dateLabel(entry.date) }} · {{ entry.name }}</option>
        </select>
      </label>
      <ol v-if="selectedSession">
        <li
          v-for="(section, index) in selectedSession.analysis.measured"
          :key="index"
        >
          {{ duration(section.seconds) }} · {{ number(section.value) }} {{ distanceBased ? 'km/h' : 'W' }}
        </li>
      </ol>
      <p v-if="selectedSession?.missing">
        Bei {{ selectedSession.missing }} aufgezeichneten Durchgängen fehlen für diesen Vergleich Strecke, Leistung oder Dauer.
      </p>
      <p v-if="selectedSession?.analysis.fade != null && !selectedSession.missing">
        Erster bis letzter gleich langer Abschnitt · Veränderung {{ number(-selectedSession.analysis.fade) }} %.
        Spannweite {{ number(selectedSession.analysis.min) }} bis {{ number(selectedSession.analysis.max) }} {{ distanceBased ? 'km/h' : 'W' }}.
      </p>
    </details>
    <p
      v-if="sensorLoading"
      role="status"
    >
      Sensordaten werden geladen oder gespeichert.
    </p>
    <p
      v-if="sensorError"
      role="alert"
    >
      {{ sensorError }}
    </p>
    <button
      v-if="sensorError && !sensorLoading"
      type="button"
      class="tm-link"
      @click="loadSensors"
    >
      Sensordaten erneut laden
    </button>
    <div :inert="sensorLoading || !sensorRevision">
      <endurance-sensor-activities
        :activities="sensorActivities"
        :zones="zones"
        :now="now"
        @update="saveSensors"
      />
    </div>
    <details>
      <summary>Intensitätszonen im Wochenverlauf</summary>
      <p>Hinterlege die Grenzwerte aus deiner Leistungsdiagnostik oder deinem Plan. Diese Übersicht zeigt geschätzte Zonenzeiten aus den Mittelwerten des Trainingstagebuchs. Die Zonenberechnung aus einzelnen Messpunkten findest du unter Sensordaten.</p>
      <details>
        <summary>Zonen aus einem persönlichen Referenzwert berechnen</summary>
        <label>Referenzmessung für {{ metrics[draft.metric] }}
          <select v-model="anchorId">
            <option value="">Messung auswählen</option>
            <option
              v-for="anchor in anchors"
              :key="anchor.id"
              :value="anchor.id"
            >{{ dateLabel(anchor.date) }} · {{ number(anchor.value) }}</option>
          </select>
        </label>
        <div class="tm-fields">
          <label
            v-for="index in [0, 1, 2, 3]"
            :key="index"
          >
            Zone {{ index + 2 }} beginnt bei Prozent des Referenzwerts
            <input
              v-model.number="percentages[index]"
              type="number"
              min="0.01"
              max="300"
              step="0.01"
            >
          </label>
        </div>
        <button
          type="button"
          class="tm-button"
          :disabled="!calibratedLimits"
          @click="applyCalibration"
        >
          Berechnete Grenzen übernehmen
        </button>
        <p>Verwende die Prozentsätze deines Trainingsplans oder deiner Leistungsdiagnostik. Die Berechnung verwendet die gewählte Messung dieser Disziplin.</p>
      </details>
      <form
        class="tm-fields"
        @submit.prevent="save"
      >
        <label>Messgröße für die Zonen
          <select
            v-model="draft.metric"
            @change="loadLimits"
          >
            <option
              v-for="(label, name) in metrics"
              :key="name"
              :value="name"
            >{{ label }}</option>
          </select>
        </label>
        <label
          v-for="index in [0, 1, 2, 3]"
          :key="index"
        >
          Untergrenze Zone {{ index + 2 }} · {{ metrics[draft.metric] }}
          <input
            v-model.number="draft.limits[index]"
            type="number"
            min="0.01"
            :max="maximum(draft.metric)"
            step="0.01"
            required
          >
        </label>
        <button
          type="submit"
          class="tm-button tm-primary"
          :disabled="!valid"
        >
          Zonen speichern
        </button>
      </form>
      <p v-if="zones">
        {{ metrics[zones.metric] }} · Grenzen {{ zones.limits.map(number).join(' / ') }}
      </p>
      <p v-else>
        Für diese Ausdauersportart sind noch keine Zonengrenzen hinterlegt.
      </p>
      <ol v-if="visibleWeeks.length">
        <li
          v-for="week in visibleWeeks"
          :key="week.start"
        >
          <strong>Ab {{ dateLabel(week.start) }}</strong>
          <ul>
            <li
              v-for="(seconds, index) in week.bins"
              :key="index"
            >
              <template v-if="zones">
                Zone {{ index + 1 }} · {{ duration(seconds) }}
                <meter
                  :aria-label="'Ausdauerzeit in Zone ' + (index + 1)"
                  min="0"
                  :max="Math.max(1, week.bins.reduce((sum, value) => sum + value, 0) + week.unknown)"
                  :value="seconds"
                />
              </template>
            </li>
            <li v-if="week.unknown">
              Ohne Zonenzuordnung · {{ duration(week.unknown) }}
            </li>
          </ul>
        </li>
      </ol>
      <p v-else>
        In den letzten acht Wochen sind keine Durchgänge dieser Ausdauersportart zugeordnet.
      </p>
    </details>
  </div>
</template>

<script>
import { cardioMetrics, enduranceProfile, intensityWeeks, recordedEnduranceSessions, usesDistance } from '../shared/sportAnalysis';
import { markRaw } from 'vue';
import TrainingWorkspace from '../controllers/trainingWorkspace';
import { goalAnalysis } from '../shared/performanceAnalysis';
import EnduranceSensorActivities from './EnduranceSensorActivities.vue';

export default {
  name: 'EnduranceAnalysis',
  components: { EnduranceSensorActivities },
  props: {
    sensorReady: { type: Boolean, default: true },
    goal: { type: Object, required: true }, goals: { type: Array, required: true },
    history: { type: Array, required: true }, catalog: { type: Array, required: true }, now: { type: Number, required: true }
  },
  emits: ['update', 'update-sensors', 'sensors-loaded'],
  data() {
    return { sensorActivities: (this.goal.sensorActivities ?? []).map(markRaw), sensorRevision: null, sensorLoading: false, sensorError: '', sessionId: '', anchorId: '', percentages: [null, null, null, null], draft: { metric: this.goal.zones?.metric ?? 'heartRate', limits: this.goal.zones?.limits.slice() ?? [null, null, null, null] } };
  },
  computed: {
    distanceBased() { return usesDistance(this.goal); },
    metrics() { return cardioMetrics[this.goal.discipline]; },
    anchors() {
      const exerciseIds = [...(this.goal.exerciseIds ?? [])].sort().join(',');
      return this.goals.filter(goal => goal.discipline === this.goal.discipline
        && [...(goal.exerciseIds ?? [])].sort().join(',') === exerciseIds)
        .flatMap(goal => goalAnalysis(goal).points.flatMap(point => {
          const value = this.draft.metric === 'speed' ? 3.6 * point.values.distance / point.values.seconds
            : point.values[this.draft.metric];
          return Number.isFinite(value) && value > 0 ? [{ id: point.id, date: point.date, value }] : [];
        })).sort((a, b) => b.date - a.date);
    },
    calibratedLimits() {
      const anchor = this.anchors.find(point => point.id === this.anchorId);
      if (!anchor || !this.percentages.every(percent => Number.isFinite(percent) && percent > 0 && percent <= 300)) return null;
      const limits = this.percentages.map(percent => Math.round(anchor.value * percent) / 100);
      return limits.every((value, index) => value > (limits[index - 1] ?? 0) && value <= this.maximum(this.draft.metric))
        ? limits : null;
    },
    zones() { return this.goal.zones; },
    visibleWeeks() {
      return intensityWeeks(this.history, this.catalog, this.now, this.goal.discipline, this.zones?.metric, this.zones?.limits, this.goal.exerciseIds)
        .filter(week => week.unknown || week.bins.some(Boolean));
    },
    sessions() { return recordedEnduranceSessions(this.history, this.catalog, this.goal.discipline, this.goal.exerciseIds, this.distanceBased); },
    selectedSession() { return this.sessions.find(entry => entry.id === this.sessionId) ?? this.sessions[0]; },
    profile() { return enduranceProfile(this.goals, this.goal.discipline, this.goal.exerciseIds, this.distanceBased); },
    profileGroups() {
      const groups = new Map();
      for (const point of this.profile) {
        if (!groups.has(point.group)) groups.set(point.group, []);
        groups.get(point.group).push(point);
      }
      return [...groups].map(([name, points]) => ({ name, points }));
    },
    valid() { return this.draft.limits.every((value, index, limits) => Number.isFinite(value) && value > (limits[index - 1] ?? 0)
      && value <= this.maximum(this.draft.metric)); }
  },
  watch: {
    sensorReady: {
      immediate: true,
      handler(ready) { if (ready) this.loadSensors(); }
    }
  },
  methods: {
    async loadSensors() {
      this.sensorLoading = true;
      this.sensorError = '';
      try {
        const { data } = await TrainingWorkspace.loadSensors(this.goal.id);
        const remoteIds = new Set([...data.activities.map(activity => activity.id), ...data.removed]);
        const legacy = (this.goal.sensorActivities ?? []).filter(activity => !remoteIds.has(activity.id));
        this.sensorRevision = data.revision;
        this.sensorActivities = [...data.activities, ...legacy].map(markRaw);
        this.$emit('sensors-loaded', { goal: this.goal.id, activities: this.sensorActivities });
        if (legacy.length) {
          const saved = await TrainingWorkspace.saveSensors(this.goal.id, this.sensorRevision, legacy, []);
          this.sensorRevision = saved.data.revision;
        }
        if (this.goal.sensorActivities?.length) this.$emit('update-sensors', []);
      } catch {
        this.sensorError = 'Die Sensordaten konnten nicht vollständig geladen oder übernommen werden.';
      } finally {
        this.sensorLoading = false;
      }
    },
    async saveSensors(activities) {
      if (!this.sensorRevision || this.sensorLoading) return;
      const previous = new Map(this.sensorActivities.map(activity => [activity.id, activity]));
      const updates = activities.filter(activity => previous.get(activity.id) !== activity);
      const ids = new Set(activities.map(activity => activity.id));
      const removed = this.sensorActivities.filter(activity => !ids.has(activity.id)).map(activity => activity.id);
      this.sensorLoading = true;
      this.sensorError = '';
      try {
        const { data } = await TrainingWorkspace.saveSensors(this.goal.id, this.sensorRevision, updates, removed);
        this.sensorRevision = data.revision;
        this.sensorActivities = activities.map(markRaw);
        this.$emit('sensors-loaded', { goal: this.goal.id, activities: this.sensorActivities });
      } catch (error) {
        this.sensorError = error.response?.status === 409
          ? 'Die Sensordaten wurden auf einem anderen Gerät geändert. Lade sie erneut, bevor du weiterarbeitest.'
          : error.response?.data?.message || 'Die Änderung an den Sensordaten konnte nicht gespeichert werden. Die gespeicherten Aufzeichnungen sind weiterhin verfügbar.';
        if (error.response?.status === 409) this.sensorRevision = null;
      } finally {
        this.sensorLoading = false;
      }
    },
    number(value) { return value.toLocaleString('de-DE', { maximumFractionDigits: 2 }); },
    dateLabel(value) { return new Date(value).toLocaleDateString('de-DE'); },
    duration(seconds) { return Math.floor(seconds / 60) + ' min ' + Math.round(seconds % 60) + ' s'; },
    maximum(metric) { return { heartRate: 300, speed: 100, power: 3000 }[metric]; },
    applyCalibration() { if (this.calibratedLimits) this.draft.limits = this.calibratedLimits; },
    loadLimits() { this.anchorId = ''; this.draft.limits = this.zones?.metric === this.draft.metric ? this.zones.limits.slice() : [null, null, null, null]; },
    save() { if (this.valid) this.$emit('update', { metric: this.draft.metric, limits: this.draft.limits.slice() }); }
  }
};
</script>
