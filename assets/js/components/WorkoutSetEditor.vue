<template>
  <div>
    <details>
      <summary>{{ label }}</summary>
      <ol class="tm-set-editor-list">
        <li
          v-for="(set, index) in logs"
          :key="set.slot || index"
        >
          <fieldset>
            <legend>{{ set.name }}, {{ set.duration == null ? 'Satz' : 'Durchgang' }} {{ position(set, index) }}</legend>
            <p>
              {{ measureText(set) }}<template v-if="set.weight">
                · {{ set.weight.toLocaleString('de-DE') }} kg
              </template><span v-if="set.effort"> · Anstrengung {{ set.effort }}/10</span>
            </p>
            <p v-if="measurementDetails(set).length">
              {{ measurementDetails(set).join(' · ') }}
            </p>
            <form
              v-if="editing === index"
              @submit.prevent="save(index)"
            >
              <div class="tm-fields">
                <label v-if="set.duration != null">Dauer korrigieren (s)<input
                  v-model.number="values.duration"
                  type="number"
                  min="1"
                  max="86400"
                  required
                ></label>
                <label v-if="set.duration != null">Strecke korrigieren (m)
                  <input
                    :value="values.distance"
                    type="number"
                    min="0"
                    max="1000000"
                    step="0.01"
                    @input="values.distance = $event.target.value === '' ? null : $event.target.valueAsNumber"
                  >
                </label>
                <label v-if="set.duration == null">Wiederholungen korrigieren<input
                  v-model.number="values.reps"
                  type="number"
                  min="1"
                  max="1000"
                  required
                ></label>
                <label v-if="set.duration == null">Gewicht korrigieren (kg)<input
                  v-model.number="values.weight"
                  type="number"
                  min="0"
                  max="9999"
                  step="0.01"
                  required
                ></label>
                <label>Anstrengung korrigieren<select v-model.number="values.effort"><option :value="null">Ohne Angabe</option><option
                  v-for="score in 10"
                  :key="score"
                  :value="score"
                >{{ score }}/10</option></select></label>
              </div>
              <training-measurement-fields
                :kind="values.analysis.kind"
                :values="values.analysis"
                :catalog="catalog"
                :choose-group="true"
                @update="values.analysis = $event"
              />
              <fieldset v-if="deviceFields.length">
                <legend>Geräteeinstellungen korrigieren</legend>
                <device-measurement-fields
                  :fields="deviceFields"
                  :values="values.deviceMeasurements"
                  @update="values.deviceMeasurements = $event"
                />
              </fieldset>
              <treadmill-phases
                v-if="values.treadmillPhases?.length"
                v-model:phases="values.treadmillPhases"
                :duration="Number(values.duration) || 0"
                :invalid="!validPhases"
              />
              <button
                type="submit"
                class="tm-button tm-primary"
                :disabled="!validPhases || !validRecordedRest(values.analysis.restBefore)"
              >
                Korrektur speichern
              </button>
              <button
                type="button"
                class="tm-link"
                @click="editing = null"
              >
                Abbrechen
              </button>
            </form>
            <button
              v-else
              type="button"
              class="tm-link"
              @click="edit(set, index)"
            >
              {{ set.duration == null ? 'Satz korrigieren' : 'Durchgang korrigieren' }}
            </button>
          </fieldset>
        </li>
      </ol>
    </details>
  </div>
</template>

<script>
import TrainingMeasurementFields from './TrainingMeasurementFields.vue';
import DeviceMeasurementFields from './DeviceMeasurementFields.vue';
import { configurableDeviceSettings } from '../shared/deviceMeasurements';
import TreadmillPhases from './TreadmillPhases.vue';
import { validTreadmillPhases } from '../shared/treadmill';
import { measureText } from '../shared/workoutSets';
import { validPrescription, validRecordedRest } from '../shared/workoutPlans';

export default {
  name: 'WorkoutSetEditor',
  components: { TreadmillPhases, TrainingMeasurementFields, DeviceMeasurementFields },
  props: {
    label: { type: String, required: true },
    logs: { type: Array, required: true },
    items: { type: Array, default: () => [] },
    catalog: { type: Array, default: () => [] }
  },
  emits: ['update'],
  data() { return { editing: null, values: null }; },
  computed: {
    deviceFields() {
      const exercise = this.items[Number(this.logs[this.editing]?.slot?.split(':')[0])];
      const fields = configurableDeviceSettings(exercise?.deviceSettings ? exercise : this.catalog.find(item => item.id === exercise?.id));
      return fields.filter(field => field.device !== 'Laufband' || !['Geschwindigkeit (km/h)', 'Steigung (%)'].includes(field.name));
    },
    validPhases() { return validTreadmillPhases(this.values?.treadmillPhases ?? [], this.values?.duration); }
  },
  methods: {
    measureText,
    validRecordedRest,
    measurementDetails({ analysis }) {
      if (!analysis) return [];
      return [
        analysis.execution,
        analysis.restBefore == null ? null : 'Pause davor ' + analysis.restBefore + ' s',
        analysis.reserve == null ? null : analysis.reserve + ' Wiederholungen in Reserve',
        analysis.heartRate == null ? null : analysis.heartRate + ' bpm',
        analysis.power == null ? null : analysis.power + ' W',
        analysis.ascent == null ? null : analysis.ascent + ' m Anstieg'
      ].filter(Boolean);
    },
    position(set, index) { return set.slot?.split(':')[1] ?? index + 1; },
    edit({ reps, weight, effort, duration, distance, treadmillPhases, analysis, deviceMeasurements }, index) {
      this.editing = index;
      this.values = { reps, weight, effort: effort ?? null, ...(duration == null ? {} : { duration, distance: distance ?? null }) };
      if (deviceMeasurements) this.values.deviceMeasurements = { ...deviceMeasurements };
      this.values.analysis = analysis ? { ...analysis } : { kind: duration == null ? 'strength' : distance == null ? 'time' : 'cardio' };
      if (treadmillPhases?.length) this.values.treadmillPhases = treadmillPhases.map(phase => ({ ...phase }));
    },
    save(index) {
      if (!this.validPhases || !validRecordedRest(this.values.analysis.restBefore) || !validPrescription({ ...this.values, sets: 1, rest: 0 })) return;
      this.$emit('update', index, this.values);
      this.editing = null;
    }
  }
};
</script>
