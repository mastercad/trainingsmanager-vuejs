<template>
  <details class="exercise-loads">
    <summary>Beanspruchte Muskeln</summary>
    <p
      v-if="loading"
      role="status"
    >
      Die Zuordnung wird geladen …
    </p>
    <p
      v-else-if="failed"
      role="alert"
    >
      Die Zuordnung konnte nicht geladen werden.
    </p>
    <p v-else-if="mobility && !muscles.length">
      Diese Übung dient der Beweglichkeit. Für den Kraftvergleich werden keine Sätze angerechnet.
    </p>
    <p v-else-if="!muscles.length">
      Für diese Übung ist noch keine Muskelzuordnung erfasst.
    </p>
    <dl v-else>
      <template
        v-for="muscle in muscles"
        :key="muscle.id"
      >
        <dt>
          <app-link :to="{ path: '/muskeln/' + muscle.id, query: returnTo ? { zurueck: returnTo } : {} }">
            {{ muscle.name }}
          </app-link>
        </dt>
        <dd>{{ labels[muscle.level] }}</dd>
      </template>
    </dl>
  </details>
</template>

<script>
import { muscleLevels } from '../shared/muscleLoad';

export default {
  name: 'ExerciseMuscleLoads',
  props: {
    muscles: { type: Array, default: () => [] },
    mobility: Boolean,
    loading: Boolean,
    failed: Boolean,
    returnTo: { type: String, default: '' }
  },
  data() { return { labels: muscleLevels }; }
};
</script>
