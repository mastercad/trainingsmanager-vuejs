<template>
  <article class="tm-prescription">
    <div class="tm-prescription-head">
      <span class="tm-icon"><b-icon
        aria-hidden="true"
        :icon="exercise.icon || 'collection'"
      /></span>
      <div>
        <h3>{{ exercise.name }}</h3>
        <p>{{ exercise.sets }} × {{ measureText(exercise) }} · {{ exercise.weight ? exercise.weight + ' kg · ' : '' }}{{ exercise.rest ? exercise.rest + ' s Pause' : 'Ohne Pause' }}</p>
      </div>
      <button
        type="button"
        class="tm-button tm-secondary tm-remove-exercise"
        aria-label="Übung entfernen"
        @click="$emit('remove')"
      >
        <b-icon
          aria-hidden="true"
          icon="trash"
        />
      </button>
    </div>
    <template v-if="showPurpose">
      <p v-if="purpose">
        {{ purpose }}
      </p>
      <app-link
        v-if="exercise.id.startsWith('catalog-')"
        class="tm-link"
        :to="{ path: '/uebungen', query: { suche: exercise.name, anleitung: exercise.id, ...(programId ? { ausPlan: programId } : {}) } }"
      >
        Anleitung für {{ exercise.name }}
      </app-link>
      <details>
        <summary>Beitrag zum Planziel festhalten</summary>
        <label>Wofür ist diese Übung im Plan?
          <input
            :value="exercise.trainingPurpose ?? ''"
            maxlength="160"
            @change="$emit('update', { trainingPurpose: $event.target.value.trim() })"
          >
        </label>
      </details>
    </template>
    <details>
      <summary>Vorgaben ändern</summary>
      <p>Diese Werte stehen beim Start bereit und lassen sich während der Übung anpassen.</p>
      <div class="tm-fields">
        <label>Sätze<input
          :aria-invalid="Boolean(errors.sets)"
          :value="exercise.sets"
          type="number"
          min="1"
          max="30"
          required
          @input="update('sets', $event)"
        ></label>
        <label v-if="exercise.reps == null">Dauer pro Durchgang (s)
          <input
            :aria-invalid="Boolean(errors.duration)"
            :value="exercise.duration"
            type="number"
            min="1"
            max="86400"
            required
            @input="update('duration', $event)"
          >
        </label>
        <label v-if="exercise.measurement === 'cardio'">Strecke pro Durchgang (m), optional
          <input
            :aria-invalid="Boolean(errors.distance)"
            :value="exercise.distance"
            type="number"
            min="0"
            max="1000000"
            step="0.01"
            @input="update('distance', $event)"
          >
        </label>
        <label v-if="exercise.reps != null">Wiederholungen<input
          :aria-invalid="Boolean(errors.reps)"
          :value="exercise.reps"
          type="number"
          min="1"
          max="1000"
          required
          @input="update('reps', $event)"
        ></label>
        <label v-if="exercise.reps != null">Gewicht (kg)<input
          :aria-invalid="Boolean(errors.weight)"
          :value="exercise.weight"
          type="number"
          min="0"
          max="9999"
          step="0.01"
          required
          @input="update('weight', $event)"
        ></label>
        <label>Pause (s)<input
          :aria-invalid="Boolean(errors.rest)"
          :value="exercise.rest"
          type="number"
          min="0"
          max="3600"
          required
          @input="update('rest', $event)"
        ></label>
      </div>
    </details>
    <ul
      v-if="Object.keys(errors).length"
      class="tm-warning"
      aria-live="polite"
    >
      <li
        v-for="(message, field) in errors"
        :key="field"
      >
        {{ message }}
      </li>
    </ul>
    <details v-if="!first || !last">
      <summary>Reihenfolge ändern</summary>
      <div class="tm-item-actions">
        <button
          type="button"
          class="tm-button tm-secondary"
          :disabled="first"
          :aria-label="exercise.name + ' nach oben verschieben'"
          @click="$emit('move', -1)"
        >
          <b-icon
            aria-hidden="true"
            icon="arrow-up"
          />
        </button>
        <button
          type="button"
          class="tm-button tm-secondary"
          :disabled="last"
          :aria-label="exercise.name + ' nach unten verschieben'"
          @click="$emit('move', 1)"
        >
          <b-icon
            aria-hidden="true"
            icon="arrow-down"
          />
        </button>
      </div>
    </details>
  </article>
</template>

<script>
import { exercisePurpose } from '../shared/planProgress';
import { prescriptionErrors } from '../shared/workoutPlans';
import { measureText } from '../shared/workoutSets';

export default {
  name: 'ExercisePrescription',
  props: {
    exercise: { type: Object, required: true },
    profile: { type: Object, default: null },
    showPurpose: Boolean,
    programId: { type: String, default: '' },
    first: Boolean,
    last: Boolean
  },
  emits: ['move', 'remove', 'update'],
  computed: {
    errors() { return prescriptionErrors(this.exercise); },
    purpose() { return exercisePurpose(this.exercise, this.profile); }
  },
  methods: {
    measureText,
    update(field, event) {
      this.$emit('update', { [field]: event.target.value === '' ? (field === 'distance' ? null : '') : event.target.valueAsNumber });
    }
  }
};
</script>
