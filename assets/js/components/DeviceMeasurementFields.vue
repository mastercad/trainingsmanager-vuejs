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
          v-for="(label, code) in field.measurement.choices"
          :key="code"
          :value="code"
        >{{ label }}</option>
      </select>
      <input
        v-else
        type="number"
        step="any"
        :min="field.measurement.min"
        :max="field.measurement.max"
        :value="values[field.id]"
        @input="change(field, $event.target.value === '' ? null : $event.target.valueAsNumber)"
      >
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
  methods: {
    label(field) {
      const unit = field.measurement.unit;
      return field.device + ' · ' + field.name + (unit && !field.name.includes('(') ? ' (' + unit + ')' : '');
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
