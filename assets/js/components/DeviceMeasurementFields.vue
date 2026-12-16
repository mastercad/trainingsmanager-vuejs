<template>
  <div
    v-if="fields.length"
    class="tm-fields"
  >
    <label
      v-for="field in fields"
      :key="field.id"
    >
      {{ label(field) }}
      <select
        v-if="field.measurement.choices"
        :value="values[field.id] ?? ''"
        @change="change(field, $event.target.value || null)"
      >
        <option value="">Keine Angabe</option>
        <option
          v-for="(choiceLabel, code) in field.measurement.choices"
          :key="code"
          :value="code"
        >{{ choiceLabel }}</option>
      </select>
      <input
        v-else
        type="number"
        step="any"
        :min="field.measurement.min"
        :max="field.measurement.max"
        :value="values[field.id]"
        :aria-invalid="Boolean(errors[field.id])"
        @input="changeNumber(field, $event.target)"
        @blur="restoreInvalid(field, $event.target)"
      >
      <small
        v-if="errors[field.id]"
        role="alert"
      >{{ errors[field.id] }}</small>
    </label>
  </div>
</template>

<script>
export default {
  props: {
    fields: { type: Array, required: true },
    values: { type: Object, default: () => ({}) }
  },
  emits: ['update'],
  data: () => ({ errors: {} }),
  methods: {
    label(field) {
      const unit = field.measurement.unit;
      return field.device + ' · ' + field.name + (unit && !field.name.includes('(') ? ' (' + unit + ')' : '');
    },
    changeNumber(field, input) {
      const value = input.valueAsNumber;
      const { min, max } = field.measurement;
      const invalid = input.validity.badInput || (input.value !== '' && (!Number.isFinite(value) || value < min || value > max));
      this.errors[field.id] = invalid ? `Gib einen Wert zwischen ${min} und ${max} ein.` : '';
      input.setCustomValidity(this.errors[field.id]);
      if (!invalid) this.change(field, input.value === '' ? null : value);
    },
    restoreInvalid(field, input) {
      if (!this.errors[field.id]) return;
      input.value = this.values[field.id] ?? '';
      input.setCustomValidity('');
      this.errors[field.id] = '';
    },
    change(field, value) {
      const next = { ...this.values };
      if (value === null || Number.isNaN(value)) delete next[field.id];
      else if (typeof value === 'string' || (value >= field.measurement.min && value <= field.measurement.max)) next[field.id] = value;
      else return;
      this.$emit('update', next);
    }
  }
};
</script>
