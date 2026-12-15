<template>
  <details>
    <summary>{{ dateLabel }} · {{ occurrence.unit.name }} · {{ status }}</summary>
    <p v-if="occurrence.attempts > 1">
      {{ occurrence.attempts }} Versuche · Der gewertete Versuch ist unten aufgeführt.
    </p>
    <div class="tm-fields">
      <div>
        <h4>Geplant</h4>
        <ul>
          <li
            v-for="item in occurrence.unit.items"
            :key="item.id"
          >
            {{ item.name }} · {{ item.sets }} × {{ measureText(item) }}<template v-if="item.targetPerSide">
              pro Seite
            </template><template v-if="item.weight">
              · {{ format(item.weight) }} kg
            </template>
          </li>
        </ul>
      </div>
      <div>
        <h4>Erfasst</h4>
        <ul v-if="occurrence.result?.logs.length">
          <li
            v-for="(set, position) in occurrence.result.logs"
            :key="set.slot || position"
          >
            {{ set.name }} · {{ measureText(set) }}{{ sides(set) }}<template v-if="set.weight">
              · {{ format(set.weight) }} kg
            </template><template v-if="set.effort != null">
              · Anstrengung {{ set.effort }} von 10
            </template>
          </li>
        </ul>
        <p v-else>
          Keine absolvierten Sätze oder Durchgänge erfasst.
        </p>
      </div>
    </div>
  </details>
</template>

<script>
import { measureText } from '../shared/workoutSets';
import { localTrainingDate, occurrenceStatus, occurrenceStatusLabels } from '../shared/trainingBlocks';

export default {
  name: 'TrainingBlockOccurrence',
  props: { occurrence: { type: Object, required: true } },
  computed: {
    dateLabel() {
      return new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
        .format(new Date(this.occurrence.date + 'T00:00:00Z'));
    },
    status() {
      return occurrenceStatusLabels[occurrenceStatus(this.occurrence, localTrainingDate(Date.now()))];
    }
  },
  methods: {
    measureText,
    format(value) { return value.toLocaleString('de-DE', { maximumFractionDigits: 2 }); },
    sides(set) {
      const exercise = this.occurrence.result.items[Number(set.slot?.split(':')[0])];
      if (!exercise?.targetPerSide) return '';
      return set.duration == null ? ' pro Seite' : ' für beide Seiten';
    }
  }
};
</script>
