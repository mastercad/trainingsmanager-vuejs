<template>
  <fieldset class="tm-treadmill">
    <legend>Laufband einstellen und protokollieren</legend>
    <p>Trage die Werte ein, die du am Laufband eingestellt hast. Änderungen kannst du nach dem Anhalten mit ihrer Startzeit ergänzen.</p>
    <div
      v-for="(phase, index) in phases"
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
      Trage für jeden Abschnitt die Geschwindigkeit ein. Änderungen müssen zeitlich aufeinanderfolgen und vor dem Ende liegen.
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
    invalid: Boolean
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
