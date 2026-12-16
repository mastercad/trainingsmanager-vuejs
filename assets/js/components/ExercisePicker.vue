<template>
  <div
    class="tm-exercise-picker"
    :class="{ 'tm-exercise-picker-with-library': library }"
    @focusout="closeWhenLeaving"
    @keydown.esc.stop="closeResults"
  >
    <label>Übung hinzufügen
      <input
        ref="searchInput"
        v-model.trim="query"
        type="search"
        placeholder="Name, Muskel oder Gerät"
        @focus="searching = true"
        @input="searching = true; added = ''"
      >
    </label>
    <app-link
      v-if="library"
      class="tm-button tm-secondary tm-picker-library"
      :to="library"
      :aria-label="libraryLabel"
    >
      <b-icon
        icon="collection"
        aria-hidden="true"
      />
      Übungsbibliothek
    </app-link>
    <label
      v-if="scoped"
      class="tm-picker-scope"
    >
      <input
        v-model="includeOther"
        type="checkbox"
        @change="searching = true"
      >
      Auch andere Übungen durchsuchen
    </label>
    <p
      v-if="!includeOther && scope.usesGeneralPrescriptions"
      class="tm-picker-scope-note"
    >
      Für das Planziel fehlen Vorgaben in diesem Bereich. Du kannst Übungen mit allgemeinen Startwerten hinzufügen.
    </p>
    <template v-if="searching && query">
      <ul
        v-if="results.length"
        class="tm-picker-results"
      >
        <li
          v-for="exercise in results"
          :key="exercise.id"
        >
          <button
            type="button"
            class="tm-picker-choice"
            :aria-label="exercise.name + ' hinzufügen'"
            @click="select(exercise)"
          >
            <img
              v-if="exercise.picture"
              :src="exercise.picture"
              alt=""
              loading="lazy"
            >
            <span><strong>{{ exercise.name }}</strong><small>{{ exercise.equipment }} · {{ exercise.area }}</small></span>
            <b-icon
              icon="plus-lg"
              aria-hidden="true"
            />
          </button>
        </li>
      </ul>
      <p
        v-else
        class="tm-picker-empty"
        role="status"
      >
        Keine passende Übung gefunden. {{ !includeOther && scoped ? 'Du kannst auch außerhalb des Trainingsbereichs und Ziels suchen.' : 'Versuche einen anderen Suchbegriff.' }}
      </p>
    </template>
    <p
      v-if="added"
      class="tm-picker-confirmation"
      role="status"
    >
      {{ added }} wurde hinzugefügt.
    </p>
  </div>
</template>

<script>
import { trainingUnitExerciseScope } from '../shared/workoutPlans';
import { matchesExercise } from '../shared/exerciseSearch';

export default {
  name: 'ExercisePicker',
  props: {
    exercises: { type: Array, required: true },
    catalogue: { type: Array, default: null },
    area: { type: String, default: '' },
    goal: { type: String, default: '' },
    library: { type: Object, default: null },
    libraryLabel: { type: String, default: 'Übungsbibliothek' }
  },
  emits: ['select'],
  data: () => ({ query: '', searching: false, added: '', includeOther: false }),
  computed: {
    scoped() { return Boolean(this.goal || (this.area && this.area !== 'Ganzkörper')); },
    scope() { return trainingUnitExerciseScope(this.catalogue ?? this.exercises, this.area, this.goal); },
    results() {
      const allowedIds = new Set((this.includeOther ? this.exercises : this.scope.exercises).map(exercise => exercise.id));
      return this.exercises.filter(exercise => allowedIds.has(exercise.id)
        && matchesExercise(exercise, { query: this.query })).slice(0, 8);
    }
  },
  methods: {
    closeResults() { this.searching = false; },
    closeWhenLeaving(event) {
      if (!this.$el.contains(event.relatedTarget)) this.closeResults();
    },
    select(exercise) {
      this.$emit('select', exercise);
      this.added = exercise.name;
      this.query = '';
      this.closeResults();
      this.$nextTick(() => this.$refs.searchInput?.focus());
    }
  }
};
</script>
