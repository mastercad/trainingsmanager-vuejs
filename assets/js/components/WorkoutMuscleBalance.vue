<template>
  <section
    v-if="items.length"
    class="tm-muscle-balance"
    aria-label="Muskelbeanspruchung im Training"
  >
    <h3>Geschätzte Muskelbeanspruchung</h3>
    <p>Hier siehst du, bei welchen deiner Kraftübungen ähnliche Bewegungen oder Muskeln zusammenkommen.</p>

    <details
      v-if="summary.overlap.length"
      ref="overlapDetails"
      open
    >
      <summary>Übungen für denselben Muskel</summary>
      <p>Die Zuordnung zeigt, wo sich Übungen überschneiden. Ob du etwas reduzieren möchtest, hängt davon ab, was du trainieren willst und wie du bisher damit zurechtgekommen bist.</p>
      <ul>
        <li
          v-for="load in summary.overlap"
          :key="load.name"
        >
          <strong>{{ load.name }}</strong> · {{ load.sets }} geplante Sätze
          <span>{{ load.exercises.join(' · ') }}</span>
          <div class="tm-item-actions">
            <button
              v-for="item in items.filter(item => load.exercises.includes(item.name) && item.sets > 1)"
              :key="item.id"
              type="button"
              class="tm-button tm-outline"
              @click="$emit('reduce', item.id)"
            >
              Ein Satz weniger bei {{ item.name }}
            </button>
          </div>
        </li>
      </ul>
      <button
        type="button"
        class="tm-button tm-outline"
        @click="$refs.overlapDetails.open = false"
      >
        Plan so lassen
      </button>
    </details>
    <p v-else-if="!summary.unknown.length">
      Unter den Übungen mit bekannter Zuordnung ist kein Muskel mehrmals als Hauptmuskel eingetragen.
    </p>

    <details v-if="summary.movementDistribution.length">
      <summary>Bewegungsmuster der Einheit</summary>
      <ul>
        <li
          v-for="group in summary.movementDistribution"
          :key="group.value"
        >
          {{ group.label }} · {{ group.sets }} geplante Sätze
          <span>{{ group.exercises.join(' · ') }}</span>
        </li>
      </ul>
    </details>

    <details v-if="summary.balance.length">
      <summary>Bewegungsausgleich prüfen</summary>
      <ul>
        <li
          v-for="pair in summary.balance"
          :key="pair.key"
        >
          <strong>{{ pair.label }}</strong>
          <p v-if="pair.firstExercises.length">
            {{ pair.firstLabel }} in deinem Plan: {{ pair.firstExercises.join(', ') }}
          </p>
          <p v-if="pair.secondExercises.length">
            {{ pair.secondLabel }} in deinem Plan: {{ pair.secondExercises.join(', ') }}
          </p>
          <div
            v-if="suggestions[pair.key].length"
            class="tm-balance-suggestions"
          >
            <p>Wenn du auch die andere Bewegung üben möchtest, passen diese Übungen dazu.</p>
            <ul>
              <li
                v-for="suggestion in suggestions[pair.key]"
                :key="suggestion.id"
              >
                <img
                  v-if="suggestion.picture"
                  :src="suggestion.picture"
                  alt=""
                  loading="lazy"
                >
                <app-link :to="{ path: '/uebungen', query: { suche: suggestion.name, variante: '1', ...(unit ? { unit } : {}) } }">
                  {{ suggestion.name }}
                </app-link>
                <span>{{ suggestion.equipment }}</span>
                <button
                  type="button"
                  class="tm-button tm-secondary"
                  :aria-label="suggestion.name + ' in die Einheit übernehmen'"
                  @click="$emit('choose', suggestion)"
                >
                  Übernehmen
                </button>
                <details>
                  <summary>Statt einer vorhandenen Übung einsetzen</summary>
                  <p>Die neue Übung übernimmt passende Startwerte.</p>
                  <div class="tm-item-actions">
                    <button
                      v-for="item in items.filter(item => [...pair.firstExercises, ...pair.secondExercises].includes(item.name))"
                      :key="item.id"
                      type="button"
                      class="tm-button tm-outline"
                      @click="$emit('replace', { from: item.id, to: suggestion })"
                    >
                      {{ item.name }} durch {{ suggestion.name }} ersetzen
                    </button>
                  </div>
                  <p
                    v-for="item in items.filter(item => [...pair.firstExercises, ...pair.secondExercises].includes(item.name))"
                    :key="'preview-' + item.id"
                  >
                    {{ replacementSummary(item, suggestion) }}
                  </p>
                </details>
              </li>
            </ul>
          </div>
        </li>
      </ul>
      <p>Bei deiner ersten Einheit ist es sinnvoll, die gewählten Übungen in Ruhe kennenzulernen.</p>
    </details>
    <p v-if="summary.otherActivities.length">
      Diese Übungen haben einen anderen Schwerpunkt und werden hier getrennt betrachtet: {{ summary.otherActivities.join(', ') }}.
    </p>
    <p v-if="summary.unknown.length || summary.unknownMovements.length">
      Für {{ unclassified }} fehlen noch Angaben für diesen Vergleich.
    </p>
  </section>
</template>

<script>
import { estimateWorkoutMinutes } from '../shared/workoutSets';
import { planItem } from '../shared/workoutPlans';
import { opposingExerciseSuggestions, summarizeMuscleLoad } from '../shared/muscleLoad';

export default {
  name: 'WorkoutMuscleBalance',
  props: {
    items: { type: Array, required: true },
    profiles: { type: Object, required: true },
    unit: { type: String, default: '' },
    prescriptionGoal: { type: String, default: undefined }
  },
  emits: ['choose', 'replace', 'reduce'],
  computed: {
    unclassified() { return [...new Set([...this.summary.unknown, ...this.summary.unknownMovements])].join(', '); },
    summary() { return summarizeMuscleLoad(this.items, this.profiles); },
    suggestions() {
      return Object.fromEntries(this.summary.balance.map(pair => [
        pair.key, opposingExerciseSuggestions(pair, this.items, this.profiles)
      ]));
    }
  },
  methods: {
    replacementSummary(original, replacement) {
      const current = estimateWorkoutMinutes({ items: this.items });
      const next = estimateWorkoutMinutes({ items: this.items.map(item => item.id === original.id ? planItem(replacement, this.prescriptionGoal) : item) });
      return original.name + ' ersetzen · geplante Dauer ' + (current === next ? 'weiterhin ca. ' + next : 'ca. ' + current + ' → ' + next) + ' Min.';
    }
  }
};
</script>
