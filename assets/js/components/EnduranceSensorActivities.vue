<template>
  <details>
    <summary>Sensordaten und Intervallziele</summary>
    <p>Importiere eine FIT- oder TCX-Datei. Der Import übernimmt Messwerte für Puls, Tempo und Leistung. GPS-Koordinaten werden dabei nicht gespeichert.</p>
    <label>Trainingsdatei auswählen
      <input
        type="file"
        accept=".fit,.tcx"
        :disabled="loading"
        @change="importFile"
      >
    </label>
    <p
      v-if="loading"
      role="status"
    >
      Die Trainingsdatei wird verarbeitet.
    </p>
    <p
      v-if="error"
      role="alert"
    >
      {{ error }}
    </p>
    <template v-if="current">
      <label>Importierte Einheit
        <select v-model="selected">
          <option
            v-for="activity in activities"
            :key="activity.id"
            :value="activity.id"
          >
            {{ activity.name }} · {{ dateLabel(activity.samples[0][0]) }}
          </option>
        </select>
      </label>
      <button
        type="button"
        class="tm-button"
        @click="exportCsv"
      >
        Sensoreinheiten als CSV exportieren
      </button>
      <button
        v-if="!confirmRemoval"
        type="button"
        class="tm-link"
        @click="confirmRemoval = true"
      >
        Importierte Einheit entfernen
      </button>
      <template v-else>
        <button
          type="button"
          class="tm-button"
          @click="remove"
        >
          Importierte Einheit endgültig entfernen
        </button>
        <button
          type="button"
          class="tm-link"
          @click="confirmRemoval = false"
        >
          Abbrechen
        </button>
      </template>
      <section
        v-if="measuredZones"
        aria-label="Zeit in Intensitätszonen aus Sensordaten"
      >
        <h4>Zonenzeiten aus Messpunkten</h4>
        <ul>
          <li
            v-for="(seconds, index) in measuredZones.bins"
            :key="index"
          >
            Zone {{ index + 1 }} · {{ duration(seconds) }}
          </li>
          <li>Ohne gültigen Messwert · {{ duration(measuredZones.missing) }}</li>
        </ul>
        <p>Der zuletzt gemessene Wert gilt bis zum nächsten Messpunkt, höchstens bei einem Abstand von zehn Sekunden. Explizite Gerätepausen zählen nicht zur Auswertung.</p>
      </section>
      <details v-if="measuredWeeks.length">
        <summary>Wochenverlauf aus Sensormesswerten</summary>
        <ol>
          <li
            v-for="week in measuredWeeks"
            :key="week.start"
          >
            <strong>Ab {{ dateLabel(week.start) }}</strong>
            <ul>
              <li
                v-for="(seconds, index) in week.bins"
                :key="index"
              >
                Zone {{ index + 1 }} · {{ duration(seconds) }}
              </li>
              <li v-if="week.missing">
                Ohne gültigen Messwert · {{ duration(week.missing) }}
              </li>
            </ul>
          </li>
        </ol>
      </details>
      <section aria-label="Auswertung einzelner Intervalle">
        <h4>Arbeits- und Erholungsabschnitte</h4>
        <p v-if="workSummary.total">
          {{ workSummary.total }} Belastungsabschnitte mit Sollwert · {{ workSummary.within }} durchgehend im Ziel ·
          {{ workSummary.outside }} vollständig gemessen, teilweise außerhalb · {{ workSummary.missing }} mit Messlücken.
        </p>
        <p v-if="!current.segments.length">
          Für diese Einheit sind noch keine Abschnitte angelegt.
        </p>
        <ol v-else>
          <li
            v-for="(section, index) in current.segments"
            :key="section.start"
          >
            <details>
              <summary>Abschnitt {{ index + 1 }} · {{ kinds[section.kind] }} · {{ duration((section.end - section.start) / 1000) }}</summary>
              <p v-if="results[index].target">
                <template v-if="results[index].known > 0">
                  {{ duration(results[index].within) }} von {{ duration(results[index].known) }} mit Messwert lagen im Zielbereich.
                  Messwertmittel {{ number(results[index].mean) }} {{ metrics[section.metric].unit }}.
                </template>
                <template v-else>
                  Für diese Zielmessgröße liegen im Abschnitt keine gültigen Messwerte vor.
                </template>
                Datenlücke {{ duration(results[index].missing) }}.
              </p>
              <p v-else>
                Für diesen Abschnitt ist noch kein Zielbereich eingetragen.
              </p>
              <button
                type="button"
                class="tm-link"
                @click="edit(section, index)"
              >
                Abschnitt bearbeiten
              </button>
              <button
                type="button"
                class="tm-link"
                @click="removeSection(index)"
              >
                Abschnitt entfernen
              </button>
            </details>
          </li>
        </ol>
        <button
          v-if="!editor"
          type="button"
          class="tm-button"
          @click="edit()"
        >
          Abschnitt anlegen
        </button>
        <form
          v-else
          class="tm-fields"
          @submit.prevent="saveSection"
        >
          <label>Abschnittstyp
            <select v-model="editor.kind">
              <option
                v-for="(label, kind) in kinds"
                :key="kind"
                :value="kind"
              >{{ label }}</option>
            </select>
          </label>
          <label>Beginn ab Aufzeichnungsstart (Sekunden)
            <input
              v-model.number="editor.from"
              type="number"
              min="0"
              :max="extent"
              step="0.001"
              required
            >
          </label>
          <label>Ende ab Aufzeichnungsstart (Sekunden)
            <input
              v-model.number="editor.to"
              type="number"
              min="0"
              :max="extent"
              step="0.001"
              required
            >
          </label>
          <label>Zielmessgröße
            <select v-model="editor.metric">
              <option :value="null">Ohne Zielwert</option>
              <option
                v-for="(metric, key) in metrics"
                :key="key"
                :value="key"
              >{{ metric.label }} ({{ metric.unit }})</option>
            </select>
          </label>
          <template v-if="editor.metric">
            <label>Zieluntergrenze
              <input
                v-model.number="editor.min"
                type="number"
                min="0"
                :max="metrics[editor.metric].max"
                step="0.01"
                required
              >
            </label>
            <label>Zielobergrenze
              <input
                v-model.number="editor.max"
                type="number"
                min="0"
                :max="metrics[editor.metric].max"
                step="0.01"
                required
              >
            </label>
          </template>
          <p v-if="!validEditor">
            Beginn und Ende müssen aufsteigend sein. Abschnitte dürfen sich nicht überschneiden.
          </p>
          <button
            type="submit"
            class="tm-button"
            :disabled="!validEditor"
          >
            Abschnitt speichern
          </button>
          <button
            type="button"
            class="tm-link"
            @click="editor = null"
          >
            Bearbeitung abbrechen
          </button>
        </form>
      </section>
    </template>
    <p v-else>
      Für dieses Ziel sind noch keine Sensoreinheiten gespeichert.
    </p>
  </details>
</template>

<script>
import { activityIsDuplicate, newSensorSection, readSensorActivities, sensorActivitiesCsv,
  sensorMetrics, sensorSectionResult, sensorZoneTimes, sensorZoneWeeks } from '../shared/sensorActivities';

const kinds = { unspecified: 'Ohne Rolle', work: 'Belastung', recovery: 'Erholung' };

export default {
  name: 'EnduranceSensorActivities',
  props: {
    activities: { type: Array, required: true },
    zones: { type: Object, default: null },
    now: { type: Number, required: true }
  },
  emits: ['update'],
  data() {
    return { selected: null, metrics: sensorMetrics, kinds, editor: null, error: '', loading: false, confirmRemoval: false };
  },
  computed: {
    current() { return this.activities.find(activity => activity.id === this.selected) ?? this.activities[0]; },
    start() { return this.current.samples[0][0]; },
    extent() { return (this.current.samples.at(-1)[0] - this.start) / 1000; },
    results() { return this.current.segments.map(section => sensorSectionResult(this.current, section)); },
    workSummary() {
      const results = this.results.filter((result, index) => result.target && this.current.segments[index].kind === 'work');
      const missing = results.filter(result => result.known <= 0 || result.missing > 0).length;
      const within = results.filter(result => result.known > 0 && result.missing === 0 && Math.abs(result.known - result.within) < 0.001).length;
      return { total: results.length, within, outside: results.length - missing - within, missing };
    },
    measuredWeeks() {
      return this.zones && sensorMetrics[this.zones.metric]
        ? sensorZoneWeeks(this.activities, this.now, this.zones.metric, this.zones.limits) : [];
    },
    measuredZones() {
      return this.zones && this.current && sensorMetrics[this.zones.metric]
        ? sensorZoneTimes(this.current, this.zones.metric, this.zones.limits) : null;
    },
    validEditor() {
      if (!this.editor) return false;
      const { from, to, metric, index, min, max } = this.editor;
      if (!Number.isFinite(from) || !Number.isFinite(to) || from < 0 || from >= to || to > this.extent) return false;
      if (metric && (!Number.isFinite(min) || !Number.isFinite(max) || min < 0 || min > max || max > sensorMetrics[metric].max)) return false;
      return !this.current.segments.some((section, position) => position !== index &&
        this.start + Math.round(from * 1000) < section.end && this.start + Math.round(to * 1000) > section.start);
    }
  },
  watch: {
    current(next, previous) {
      if (next?.id !== previous?.id) {
        this.editor = null;
        this.confirmRemoval = false;
      }
    }
  },
  methods: {
    dateLabel(time) { return new Date(time).toLocaleDateString('de-DE'); },
    number(value) { return value.toLocaleString('de-DE', { maximumFractionDigits: 2 }); },
    duration(seconds) {
      const total = Math.round(seconds);
      return Math.floor(total / 60) + ' min ' + total % 60 + ' s';
    },
    async importFile(event) {
      const input = event.target;
      const file = input.files[0];
      if (!file) return;
      this.loading = true;
      this.error = '';
      try {
        const result = await readSensorActivities(file);
        const selected = [...this.activities];
        let duplicates = 0;
        for (const activity of result.activities) {
          if (activityIsDuplicate(activity, selected)) duplicates++;
          else selected.push(activity);
        }
        if (selected.length > this.activities.length) {
          this.selected = selected[this.activities.length].id;
          this.$emit('update', selected);
        }
        this.error = [
          ...(duplicates ? [duplicates === 1 ? 'Eine Aufzeichnung wurde bereits importiert.' : duplicates + ' Aufzeichnungen waren bereits importiert.'] : []),
          ...result.skipped.map(entry => 'Aktivität ' + entry.position + ' übersprungen. ' + entry.message)
        ].join(' ');
      } catch (error) {
        this.error = error instanceof Error ? error.message : 'Die Trainingsdatei konnte nicht ausgewertet werden.';
      } finally {
        this.loading = false;
        input.value = '';
      }
    },
    exportCsv() {
      const url = URL.createObjectURL(new Blob([sensorActivitiesCsv(this.activities)], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'trainingsmanager-sensordaten.csv';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    remove() {
      this.$emit('update', this.activities.filter(activity => activity.id !== this.current.id));
      this.selected = null;
      this.confirmRemoval = false;
    },
    edit(section, index = -1) {
      const value = section ?? newSensorSection(this.start, this.start);
      this.editor = {
        index, kind: value.kind, metric: value.metric, min: value.min, max: value.max,
        from: (value.start - this.start) / 1000, to: (value.end - this.start) / 1000
      };
    },
    saveSection() {
      if (!this.validEditor) return;
      const { index, kind, from, to, metric, min, max } = this.editor;
      this.updateSections([...this.current.segments.filter((_, position) => position !== index), {
        start: this.start + Math.round(from * 1000), end: this.start + Math.round(to * 1000),
        kind, metric, min: metric ? min : null, max: metric ? max : null
      }].sort((a, b) => a.start - b.start));
      this.editor = null;
    },
    removeSection(index) {
      this.updateSections(this.current.segments.filter((_, position) => position !== index));
      this.editor = null;
    },
    updateSections(segments) {
      this.$emit('update', this.activities.map(activity => activity.id === this.current.id ? { ...activity, segments } : activity));
    }
  }
};
</script>
