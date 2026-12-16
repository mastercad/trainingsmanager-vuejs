<template>
  <div class="tm-fields">
    <label v-if="showResponse">
      Wie war dieser Satz oder Durchgang?
      <select
        :value="values.response ?? ''"
        @change="$emit('update', { ...values, response: $event.target.value || null })"
      >
        <option value="">Ohne Rückmeldung</option>
        <option
          v-for="(label, value) in loadResponses"
          :key="value"
          :value="value"
        >{{ label }}</option>
      </select>
    </label>
    <label v-if="groups.length">
      Trainingsbereich (optional)
      <select
        :value="values.group ?? ''"
        @change="$emit('update', groupSelection($event.target.value))"
      >
        <option value="">Ohne Zuordnung</option>
        <option
          v-for="group in groups"
          :key="group.value"
          :value="group.value"
        >{{ group.label }}</option>
      </select>
    </label>
    <label v-if="kind === 'cardio'">Ausdauersportart (optional)
      <select
        :value="values.discipline ?? ''"
        @change="$emit('update', { ...values, discipline: $event.target.value || null })"
      >
        <option value="">Allgemeine Ausdauer</option>
        <option value="run">Laufen</option>
        <option value="cycle">Rad / Ergometer</option>
      </select>
    </label>
    <label v-if="showRest">
      Tatsächliche Pause vor diesem Satz oder Durchgang (s, optional)
      <input
        type="number"
        min="0"
        max="86400"
        step="1"
        :value="values.restBefore ?? ''"
        @input="update(restField, $event.target)"
      >
    </label>
    <label
      v-for="field in fields"
      :key="field.key"
    >
      {{ field.label }}
      <input
        :type="field.max ? 'number' : 'text'"
        :min="field.max ? 0 : null"
        :max="field.max ?? null"
        :maxlength="field.max ? null : 120"
        :value="values[field.key] ?? ''"
        @input="update(field, $event.target)"
      >
    </label>
  </div>
</template>

<script>
import { loadResponses } from '../shared/loadEvidenceLabels';
import { catalogueMovementOptions } from '../shared/muscleLoad';

const context = { key: 'execution', label: 'Ausführung oder Geräteeinstellung (optional)' };

export default {
  name: 'TrainingMeasurementFields',
  props: {
    kind: { type: String, required: true },
    values: { type: Object, required: true },
    catalog: { type: Array, default: () => [] },
    chooseGroup: { type: Boolean, default: false },
    showResponse: { type: Boolean, default: true },
    showRest: { type: Boolean, default: true }
  },
  emits: ['update'],
  data: () => ({ loadResponses, restField: { key: 'restBefore', max: 86400 } }),
  computed: {
    groups() {
      if (!this.chooseGroup) return [];
      const movementOptions = catalogueMovementOptions(this.catalog);
      if (this.kind === 'strength') return movementOptions.filter(group => group.value !== 'mobility');
      if (this.kind === 'cardio') return [{ value: 'cardio', label: 'Ausdauer' }];
      return [
        { value: 'hold', label: 'Halteübung ohne Bewegungszuordnung' },
        { value: 'breathing', label: 'Atemübung' },
        ...movementOptions
      ];
    },
    fields() {
      if (this.kind === 'cardio') return [
        { key: 'heartRate', label: 'Mittlere Herzfrequenz (bpm, optional)', max: 300 },
        { key: 'power', label: 'Mittlere Leistung (W, optional)', max: 3000 },
        { key: 'ascent', label: 'Anstieg (m, optional)', max: 20000 },
        { ...context, label: 'Strecke, Gerät oder Widerstandsstufe (optional)' }
      ];
      if (this.kind === 'strength') return [
        { key: 'reserve', label: 'Geschätzte verbleibende Wiederholungen (optional)', max: 30 },
        context
      ];
      return [{ ...context, label: 'Position, Unterstützung oder Bewegungsumfang (optional)' }];
    }
  },
  methods: {
    groupSelection(group) {
      if (this.kind === 'strength' || group === 'cardio') return { ...this.values, group: group || null };
      const values = { ...this.values };
      delete values.heartRate;
      delete values.power;
      delete values.ascent;
      delete values.discipline;
      return { ...values, group: group || null };
    },
    update(field, input) {
      this.$emit('update', {
        ...this.values,
        [field.key]: input.value === '' ? null : field.max ? input.valueAsNumber : input.value
      });
    }
  }
};
</script>
