<template>
  <details>
    <summary>Sportartspezifische Messdaten ergänzen</summary>
    <div class="tm-fields">
      <label
        v-for="(label, field) in textFields"
        :key="field"
      >
        {{ label }}<input
          :value="test.details[field] ?? ''"
          maxlength="120"
          @input="change('details', field, $event.target.value.trim())"
        >
      </label>
      <label
        v-for="(spec, field) in numbers"
        :key="field"
      >
        {{ spec[0] }}<input
          :value="test.extras[field] ?? ''"
          type="number"
          min="0"
          :max="spec[1]"
          :step="spec[2]"
          @input="change('extras', field, $event.target.value === '' ? null : $event.target.valueAsNumber)"
        >
      </label>
    </div>
    <template v-if="endurance">
      <h4>Abschnitte oder Intervalle</h4>
      <p>Markiere Belastung und Erholung. Der Vergleich vom ersten zum letzten Belastungsabschnitt verwendet gleich lange Belastungen mit gleichen Zielvorgaben.</p>
      <button
        type="button"
        class="tm-button"
        @click="sections([...test.sections, { seconds: null, [measure]: null, kind: 'unspecified' }])"
      >
        Abschnitt hinzufügen
      </button>
      <fieldset
        v-for="(section, index) in test.sections"
        :key="index"
        class="tm-fields"
      >
        <legend>Abschnitt {{ index + 1 }}</legend>
        <label>Art des Abschnitts
          <select
            :value="section.kind ?? 'unspecified'"
            @change="sectionValue(index, 'kind', $event.target.value)"
          >
            <option value="unspecified">Ohne Rolle</option>
            <option value="work">Belastung</option>
            <option value="recovery">Erholung</option>
          </select>
        </label>

        <label>Dauer (s)<input
          :value="section.seconds"
          type="number"
          min="1"
          max="86400"
          required
          @input="sectionValue(index, 'seconds', $event.target.valueAsNumber)"
        ></label>
        <label>{{ measure === 'distance' ? 'Strecke (m)' : 'Mittlere Leistung (W)' }}
          <input
            :value="section[measure]"
            type="number"
            min="0"
            :max="measure === 'distance' ? 1000000 : 3000"
            step="0.01"
            required
            @input="sectionValue(index, measure, $event.target.valueAsNumber)"
          >
        </label>
        <label>Soll-Dauer (s, optional)
          <input
            :value="section.targetSeconds ?? ''"
            type="number"
            min="1"
            max="86400"
            step="1"
            @input="optionalSectionValue(index, 'targetSeconds', $event.target)"
          >
        </label>
        <label>Untere Zielgrenze ({{ targetUnit }}, optional)
          <input
            :value="section.targetMin ?? ''"
            type="number"
            min="0"
            :max="targetMaximum"
            step="0.01"
            @input="optionalSectionValue(index, 'targetMin', $event.target)"
          >
        </label>
        <label>Obere Zielgrenze ({{ targetUnit }}, optional)
          <input
            :value="section.targetMax ?? ''"
            type="number"
            :min="section.targetMin ?? 0"
            :max="targetMaximum"
            step="0.01"
            @input="optionalSectionValue(index, 'targetMax', $event.target)"
          >
        </label>
        <button
          type="button"
          class="tm-link"
          @click="sections(test.sections.filter((_, position) => position !== index))"
        >
          Abschnitt {{ index + 1 }} entfernen
        </button>
      </fieldset>
    </template>
    <template v-if="discipline === 'skill' || discipline === 'street'">
      <h4>Einzelne Versuche</h4>
      <button
        type="button"
        class="tm-button"
        @click="attempts([...test.attemptLog, { valid: false, phase: '' }])"
      >
        Versuch hinzufügen
      </button>
      <fieldset
        v-for="(attempt, index) in test.attemptLog"
        :key="index"
        class="tm-fields"
      >
        <legend>Versuch {{ index + 1 }}</legend>
        <label><input
          type="checkbox"
          :checked="attempt.valid"
          @change="attemptValue(index, { valid: $event.target.checked })"
        > Nach dem eingetragenen Standard gültig</label>
        <label v-if="!attempt.valid">Beobachtete Phase beim Fehlversuch<input
          :value="attempt.phase"
          maxlength="120"
          @input="attemptValue(index, { phase: $event.target.value.trim() })"
        ></label>
        <button
          type="button"
          class="tm-link"
          @click="attempts(test.attemptLog.filter((_, position) => position !== index))"
        >
          Versuch {{ index + 1 }} entfernen
        </button>
      </fieldset>
    </template>
    <p v-if="invalidAttempts">
      Die Zahl gültiger Versuche darf die Zahl der Versuche nicht überschreiten.
    </p>
  </details>
</template>

<script>
import { testDetails, optionalSportNumbers } from '../shared/sportAnalysis';

export default {
  name: 'SportTestDetails',
  props: {
    discipline: { type: String, required: true },
    fields: { type: Array, required: true },
    distanceBased: { type: Boolean, default: true },
    test: { type: Object, required: true }
  },
  emits: ['update'],
  computed: {
    endurance() { return ['run', 'cycle', 'endurance'].includes(this.discipline); },
    measure() { return this.distanceBased ? 'distance' : 'power'; },
    targetUnit() { return this.distanceBased ? 'km/h' : 'W'; },
    targetMaximum() { return this.distanceBased ? 300 : 3000; },
    textFields() { return testDetails[this.discipline]; },
    numbers() {
      return Object.fromEntries(Object.entries(optionalSportNumbers[this.discipline]).filter(([field]) => !this.fields.includes(field)));
    },
    invalidAttempts() { return this.test.extras.valid > this.test.extras.attempts; }
  },
  methods: {
    change(group, key, value) { this.$emit('update', { ...this.test, [group]: { ...this.test[group], [key]: value } }); },
    sections(value) { this.$emit('update', { ...this.test, sections: value }); },
    attempts(value) { this.$emit('update', { ...this.test, attemptLog: value }); },
    attemptValue(index, change) {
      this.attempts(this.test.attemptLog.map((attempt, position) => position === index ? { ...attempt, ...change } : attempt));
    },
    optionalSectionValue(index, key, input) {
      this.sectionValue(index, key, input.value === '' ? null : input.valueAsNumber);
    },
    sectionValue(index, key, value) {
      this.sections(this.test.sections.map((section, position) => position === index ? { ...section, [key]: value } : section));
    }
  }
};
</script>
