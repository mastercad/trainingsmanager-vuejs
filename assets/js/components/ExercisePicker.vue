<template>
  <div class="tm-exercise-picker">
    <label>Übung hinzufügen
      <input
        ref="searchInput"
        v-model.trim="query"
        type="search"
        placeholder="Name, Muskel oder Gerät"
        @focus="searching = true"
      >
    </label>
    <template v-if="searching">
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
        role="status"
      >
        Keine passende Übung für diese Suche. In der Übungsbibliothek kannst du weitere Filter verwenden.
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
import { matchesExercise } from '../shared/exerciseSearch';

export default {
  name: 'ExercisePicker',
  props: { exercises: { type: Array, required: true } },
  emits: ['select'],
  data: () => ({ query: '', searching: false, added: '' }),
  computed: {
    results() { return this.exercises.filter(exercise => matchesExercise(exercise, this)).slice(0, 8); }
  },
  methods: {
    select(exercise) {
      this.$emit('select', exercise);
      this.added = exercise.name;
      this.$nextTick(() => this.$refs.searchInput?.focus());
    }
  }
};
</script>
