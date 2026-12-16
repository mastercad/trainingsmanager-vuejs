<template>
  <details class="tm-instructions">
    <summary>Vorgaben nach Trainingsziel</summary>
    <p>Der Schlüssel verbindet die Vorgabe mit einem Trainingsziel. „default“ ist die Vorgabe beim manuellen Hinzufügen.</p>
    <label>Vorgabe bearbeiten
      <select v-model="selected">
        <option value="">Auswählen</option>
        <option
          v-for="(preset, key) in presets"
          :key="key"
          :value="key"
        >{{ preset.label || key }} ({{ key }})</option>
      </select>
    </label>
    <div
      v-if="current"
      class="tm-fields"
    >
      <label>Name <input
        :value="current.label"
        maxlength="80"
        @input="update('label', $event.target.value)"
      ></label>
      <label>Messart
        <select
          :value="mode"
          @change="setMode($event.target.value)"
        >
          <option value="reps">Wiederholungen</option>
          <option value="duration">Dauer</option>
        </select>
      </label>
      <label
        v-for="[key, label, min, max] in fields"
        :key="key"
      >{{ label }}
        <input
          type="number"
          :min="min"
          :max="max"
          :value="current[key]"
          @input="update(key, $event.target.valueAsNumber)"
        >
      </label>
      <label>Quelle, optional <input
        type="url"
        :value="current.source"
        @change="update('source', $event.target.value || null)"
      ></label>
      <button
        type="button"
        class="tm-button tm-secondary"
        @click="remove"
      >
        Vorgabe entfernen
      </button>
    </div>
    <div class="tm-fields">
      <label>Schlüssel für neues Trainingsziel
        <input
          v-model.trim="newKey"
          maxlength="32"
          list="exercise-prescription-goals"
        >
        <datalist id="exercise-prescription-goals">
          <option
            v-for="key in commonGoals"
            :key="key"
            :value="key"
          />
        </datalist>
      </label>
      <button
        type="button"
        class="tm-button tm-secondary"
        :disabled="!canAdd"
        @click="add"
      >
        Zielvorgabe hinzufügen
      </button>
    </div>
  </details>
</template>

<script>
export default {
  name: 'ExerciseGoalPresets',
  props: { presets: { type: Object, default: () => ({}) } },
  emits: ['update'],
  data: () => ({
    selected: '', newKey: '',
    commonGoals: ['default', 'activity', 'endurance', 'strength', 'hypertrophy', 'muscular-endurance', 'power', 'technique', 'mobility', 'stretch']
  }),
  computed: {
    current() { return this.presets[this.selected]; },
    mode() { return Object.hasOwn(this.current ?? {}, 'duration') ? 'duration' : 'reps'; },
    canAdd() { return /^[a-z][a-z0-9-]{0,31}$/.test(this.newKey) && !Object.hasOwn(this.presets, this.newKey); },
    fields() {
      const common = [['sets', 'Sätze oder Durchgänge', 1, 30], ['rest', 'Pause (s)', 0, 3600]];
      return this.mode === 'duration'
        ? [...common, ['duration', 'Dauer (s)', 1, 86400], ['minimumDuration', 'Untergrenze für den Vorschlag (s)', 1, 86400]]
        : [...common, ['reps', 'Wiederholungen', 1, 1000], ['lift', 'Heben (s)', 0, 120], ['hold', 'Halten (s)', 0, 120], ['lower', 'Senken (s)', 0, 120]];
    }
  },
  methods: {
    add() {
      if (!this.canAdd) return;
      this.selected = this.newKey;
      this.$emit('update', { ...this.presets, [this.selected]: { label: '', sets: null, rest: null, reps: null } });
      this.newKey = '';
    },
    remove() {
      const presets = { ...this.presets };
      delete presets[this.selected];
      this.$emit('update', presets);
      this.selected = '';
    },
    update(key, value) {
      this.$emit('update', { ...this.presets, [this.selected]: { ...this.current, [key]: Number.isNaN(value) ? null : value } });
    },
    setMode(mode) {
      const { label, sets, rest, source } = this.current;
      this.$emit('update', { ...this.presets, [this.selected]: { label, sets, rest, source, [mode]: null } });
    }
  }
};
</script>
