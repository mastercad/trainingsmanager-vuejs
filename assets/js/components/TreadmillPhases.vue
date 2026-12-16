<template>
  <fieldset class="tm-treadmill">
    <legend>Laufbandwerte (optional)</legend>
    <p v-if="!setupOnly">
      Ergänze bei Bedarf die eingestellte Geschwindigkeit. Wenn du sie oder die Steigung geändert hast, trage ein, wann die Änderung begann.
    </p>
    <div
      v-for="(phase, index) in phases"
      v-show="!setupOnly || index === 0"
      :key="index"
      class="tm-fields"
    >
      <strong>{{ index === 0 ? 'Beim Start' : 'Änderung ' + index }}</strong>
      <label v-if="index">Ab Sekunde
        <input
          type="number"
          min="1"
          :max="duration - 1"
          :value="phase.at"
          @input="change(index, 'at', $event)"
        >
      </label>
      <label>Geschwindigkeit (km/h)
        <input
          type="number"
          min="0"
          max="100"
          step="any"
          :value="phase.speed"
          @input="change(index, 'speed', $event)"
        >
      </label>
      <label>Steigung (%), optional
        <input
          type="number"
          min="-100"
          max="100"
          step="any"
          :value="phase.incline"
          @input="change(index, 'incline', $event)"
        >
      </label>
      <button
        v-if="index"
        type="button"
        class="tm-link"
        @click="$emit('update:phases', phases.filter((_, position) => position !== index))"
      >
        Änderung {{ index }} entfernen
      </button>
    </div>
    <button
      v-if="!setupOnly"
      type="button"
      class="tm-button tm-secondary"
      :disabled="phases.length >= 60 || duration <= 1"
      @click="add"
    >
      Wechsel von Tempo oder Steigung eintragen
    </button>
    <p
      v-if="invalid"
      role="status"
    >
      Trage für jeden Abschnitt Geschwindigkeit oder Steigung ein. Änderungen müssen zeitlich aufeinanderfolgen und vor dem Ende liegen.
    </p>
  </fieldset>
</template>

<script>
export default {
  name: 'TreadmillPhases',
  props: {
    phases: { type: Array, required: true },
    duration: { type: Number, required: true },
    elapsed: { type: Number, default: 0 },
    invalid: Boolean,
    setupOnly: Boolean
  },
  emits: ['update:phases'],
  methods: {
    change(index, key, event) {
      const current = event.target;
      const value = current.value === '' ? null : current.valueAsNumber;
      this.$emit('update:phases', this.phases.map((phase, position) => position === index ? { ...phase, [key]: value } : phase));
    },
    add() {
      const last = this.phases.at(-1);
      const knownOffset = this.elapsed > (last.at ?? 0) && this.elapsed < this.duration;
      this.$emit('update:phases', [...this.phases, { at: knownOffset ? this.elapsed : null, speed: last.speed, incline: last.incline }]);
    }
  }
};
</script>
