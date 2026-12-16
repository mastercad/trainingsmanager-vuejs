<template>
  <section
    class="tm-card tm-body-history"
    aria-labelledby="body-history-title"
  >
    <div class="tm-sectionhead tm-profile-heading">
      <h2 id="body-history-title">
        Körpermaße im Verlauf
      </h2>
      <app-link
        v-if="!editableHere"
        class="tm-button tm-outline"
        :to="{ path: '/profil', query: { bereich: 'koerpermasse' } }"
      >
        Körpermaße im Profil bearbeiten
      </app-link>
    </div>
    <p v-if="!series.length">
      Trage einen Messwert ein, um hier deinen Verlauf zu sehen.
    </p>
    <template v-else>
      <p>{{ baselineDate ? 'Der Planvergleich verwendet je Maß den letzten Wert bis zum ersten aufgezeichneten Training.' : 'Die Übersicht vergleicht je Maß den ersten und letzten Eintrag.' }}</p>
      <details
        v-if="dates.length > 1"
        class="tm-body-history-period"
      >
        <summary>Zwei Messdaten auswählen</summary>
        <div class="tm-profile-dates">
          <label>Von
            <select v-model="from">
              <option value="">Datum auswählen</option>
              <option
                v-for="date in dates"
                :key="date"
                :value="date"
                :disabled="Boolean(to && date >= to)"
              >{{ dateLabel(date) }}</option>
            </select>
          </label>
          <label>Bis
            <select v-model="to">
              <option value="">Datum auswählen</option>
              <option
                v-for="date in dates"
                :key="date"
                :value="date"
                :disabled="Boolean(from && date <= from)"
              >{{ dateLabel(date) }}</option>
            </select>
          </label>
        </div>
        <p
          v-if="Boolean(from) !== Boolean(to)"
          role="status"
        >
          Wähle beide Daten, um alle Maße für diese zwei Tage zu vergleichen.
        </p>
        <button
          v-if="from || to"
          type="button"
          class="tm-button tm-outline"
          @click="from = ''; to = ''"
        >
          Zum Standardvergleich
        </button>
      </details>

      <div class="tm-body-history-grid">
        <section
          v-for="entry in series"
          :key="entry.key"
          class="tm-body-history-metric"
          :aria-labelledby="'body-history-' + entry.key"
        >
          <h3 :id="'body-history-' + entry.key">
            {{ entry.label }}
          </h3>
          <dl class="tm-body-history-summary">
            <div v-if="entry.baseline && entry.baseline.date !== entry.latest?.date">
              <dt>Ausgangswert</dt>
              <dd>{{ format(entry.baseline.value, entry.unit) }}<small>{{ dateLabel(entry.baseline.date) }}</small></dd>
            </div>
            <div v-if="entry.latest">
              <dt>{{ exactDates ? 'Vergleichswert' : entry.points.length === 1 ? 'Erste Messung' : 'Letzter Messwert' }}</dt>
              <dd>{{ format(entry.latest.value, entry.unit) }}<small>{{ dateLabel(entry.latest.date) }}</small></dd>
            </div>
            <div
              v-if="entry.change !== null"
              class="tm-body-history-change"
            >
              <dt>Veränderung</dt>
              <dd>{{ format(entry.change, entry.unit, true) }}</dd>
            </div>
          </dl>
          <p v-if="exactDates && !entry.baseline">
            Kein Messwert für den {{ dateLabel(from) }}.
          </p>
          <p v-if="exactDates && !entry.latest">
            Kein Messwert für den {{ dateLabel(to) }}.
          </p>
          <p v-if="!exactDates && !entry.baseline">
            Zum Trainingsstart fehlt ein Ausgangswert.
          </p>
          <p v-else-if="!exactDates && entry.change === null">
            {{ baselineDate && entry.points.length > 1 ? 'Seit dem Ausgangswert fehlt eine weitere Messung.' : 'Eine zweite Messung fehlt.' }}
          </p>
          <details>
            <summary>Einzelne Messwerte ansehen</summary>
            <table class="tm-body-history-table">
              <thead>
                <tr>
                  <th scope="col">
                    Messdatum
                  </th><th scope="col">
                    Messwert
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="point in entry.points"
                  :key="point.date"
                >
                  <td>{{ dateLabel(point.date) }}</td><td>{{ format(point.value, entry.unit) }}</td>
                </tr>
              </tbody>
            </table>
          </details>
        </section>
      </div>
      <details
        v-if="unmeasured.length"
        class="tm-body-history-period"
      >
        <summary>Maße ohne Eintrag</summary>
        <ul>
          <li
            v-for="label in unmeasured"
            :key="label"
          >
            {{ label }}
          </li>
        </ul>
      </details>
    </template>
  </section>
</template>

<script>
export default {
  props: {
    fields: { type: Object, required: true },
    records: { type: Array, required: true },
    baselineDate: { type: String, default: '' },
    editableHere: Boolean
  },
  data: () => ({ from: '', to: '' }),
  computed: {
    sortedRecords() { return [...this.records].sort((a, b) => a.date.localeCompare(b.date)); },
    dates() {
      const keys = Object.keys(this.fields);
      return this.sortedRecords.filter(record => keys.some(key => Number.isFinite(record.values[key]))).map(record => record.date);
    },
    exactDates() { return Boolean(this.from && this.to && this.from < this.to); },
    series() {
      return Object.entries(this.fields).flatMap(([key, [label, unit]]) => {
        const points = this.sortedRecords.filter(record => Number.isFinite(record.values[key]))
          .map(record => ({ date: record.date, value: record.values[key] }));
        if (!points.length) return [];
        const baseline = this.exactDates ? points.find(point => point.date === this.from)
          : this.baselineDate ? points.findLast(point => point.date <= this.baselineDate) : points[0];
        const latest = this.exactDates ? points.find(point => point.date === this.to) : points.at(-1);
        const change = baseline && latest && baseline.date < latest.date ? latest.value - baseline.value : null;
        return [{ key, label, unit, points, baseline, latest, change }];
      });
    },
    unmeasured() {
      const measured = new Set(this.series.map(entry => entry.key));
      return Object.entries(this.fields).filter(([key]) => !measured.has(key)).map(([, [label]]) => label);
    }
  },
  methods: {
    format(value, unit, signed = false) {
      return value.toLocaleString('de-DE', { maximumFractionDigits: 2, signDisplay: signed ? 'exceptZero' : 'auto' }) + ' ' + unit;
    },
    dateLabel(date) { return new Date(date + 'T12:00:00').toLocaleDateString('de-DE'); }
  }
};
</script>
