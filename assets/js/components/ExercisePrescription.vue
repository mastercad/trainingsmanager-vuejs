<template>
  <article
    class="tm-prescription"
    :class="{ 'tm-prescription-drop': dropActive }"
    @dragover="highlightDrop"
    @dragleave="clearDrop"
    @drop="dropExercise"
  >
    <div class="tm-prescription-head">
      <span
        v-if="orderGroup && (!first || !last)"
        class="tm-prescription-handle"
        :title="exercise.name + ' an eine andere Position ziehen'"
        draggable="true"
        @dragstart="startDrag"
        @dragend="dropActive = false"
      ><b-icon
        icon="grip-vertical"
        aria-hidden="true"
      /></span>
      <div>
        <h3>{{ exercise.name }}</h3>
        <p v-if="!Object.keys(errors).length">
          {{ dose }}
        </p>
        <p v-else>
          Vorgaben ergänzen
        </p>
        <p
          v-if="contextNote"
          class="tm-prescription-context"
        >
          {{ contextNote }}
        </p>
      </div>
    </div>
    <div class="tm-prescription-links">
      <app-link
        v-if="showPurpose && exercise.id.startsWith('catalog-')"
        class="tm-button tm-outline"
        :aria-label="'Anleitung für ' + exercise.name"
        :to="{ path: '/uebungen', query: { suche: exercise.name, anleitung: exercise.id, ...(programId ? { ausPlan: programId } : {}) } }"
      >
        Anleitung
      </app-link>
      <details class="tm-prescription-settings">
        <summary class="tm-button tm-outline">
          Vorgaben ändern
        </summary>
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
          <template v-if="exercise.reps != null">
            <label
              v-for="[phase, label] in tempoFields"
              :key="phase"
            >{{ label }}
              <input
                :value="exercise[phase]"
                :aria-invalid="Boolean(errors[phase])"
                type="number"
                min="0"
                max="120"
                @input="update(phase, $event)"
              >
            </label>
          </template>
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
        <fieldset v-if="deviceFields.length">
          <legend>Geräteeinstellungen für diese Übung</legend>
          <p>Trage nur Einstellungen ein, die dein Gerät unterstützt.</p>
          <device-measurement-fields
            :fields="deviceFields"
            :values="exercise.deviceTargets"
            @update="$emit('update', { deviceTargets: $event })"
          />
        </fieldset>
        <label v-if="showPurpose">Persönliche Notiz zur Übung
          <input
            :value="exercise.trainingPurpose ?? ''"
            maxlength="160"
            @change="$emit('update', { trainingPurpose: $event.target.value.trim() })"
          >
        </label>
      </details>
    </div>
    <div class="tm-prescription-actions">
      <template v-if="!first || !last">
        <button
          type="button"
          class="tm-button tm-secondary"
          :disabled="first"
          :aria-label="exercise.name + ' nach oben verschieben'"
          title="Nach oben"
          @click="move(-1)"
        >
          <b-icon
            icon="arrow-up"
            aria-hidden="true"
          />
        </button>
        <button
          type="button"
          class="tm-button tm-secondary"
          :disabled="last"
          :aria-label="exercise.name + ' nach unten verschieben'"
          title="Nach unten"
          @click="move(1)"
        >
          <b-icon
            icon="arrow-down"
            aria-hidden="true"
          />
        </button>
      </template>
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
  </article>
</template>

<script>
import { matchesTrainingArea, prescriptionErrors, prescriptionValues } from '../shared/workoutPlans';
import DeviceMeasurementFields from './DeviceMeasurementFields.vue';
import { configurableDeviceSettings } from '../shared/deviceMeasurements';
import { beginnerMeasure } from '../shared/exercisePresentation';

export default {
  name: 'ExercisePrescription',
  components: { DeviceMeasurementFields },
  props: {
    exercise: { type: Object, required: true },
    trainingArea: { type: String, default: '' },
    planGoal: { type: String, default: '' },
    profile: { type: Object, default: null },
    showPurpose: Boolean,
    programId: { type: String, default: '' },
    orderGroup: { type: String, default: '' },
    position: { type: Number, default: 0 },
    first: Boolean,
    last: Boolean
  },
  emits: ['move', 'reorder', 'remove', 'update'],
  data: () => ({ dropActive: false, tempoFields: [['lift', 'Heben (s)'], ['hold', 'Halten (s)'], ['lower', 'Senken (s)']] }),
  computed: {
    deviceFields() { return configurableDeviceSettings(this.profile ?? this.exercise); },
    dose() {
      const exercise = this.exercise;
      const measured = beginnerMeasure(exercise);
      const rounds = exercise.sets === 1 ? measured : exercise.sets + ' Durchgänge mit je ' + measured;
      const load = exercise.weight ? 'mit ' + exercise.weight + ' kg' : '';
      const pause = exercise.rest ? beginnerMeasure({ duration: exercise.rest }) + ' Pause' : 'Ohne Pause';
      return [rounds, load, exercise.sets > 1 ? pause : ''].filter(Boolean).join(' · ');
    },
    contextNote() {
      if (!this.showPurpose || !this.profile) return '';
      const outside = this.trainingArea && !matchesTrainingArea(this.profile, this.trainingArea) ? 'Außerhalb des gewählten Trainingsbereichs' : '';
      const preset = this.profile.prescriptions?.[this.planGoal];
      const values = preset && prescriptionValues(this.profile, this.planGoal);
      const matching = values && Object.entries(values).every(([key, value]) => (this.exercise[key] ?? null) === value);
      const goal = !this.planGoal ? '' : !preset ? 'Keine Katalogvorgabe für das Planziel'
        : matching ? 'Vorgaben passend zum Planziel übernommen' : 'Von der Zielvorgabe abweichende Werte';
      return [outside, goal].filter(Boolean).join(' · ');
    },
    errors() { return prescriptionErrors(this.exercise); },
    dragType() { return 'application/x-tm-exercise-' + encodeURIComponent(this.orderGroup).toLowerCase(); }
  },
  methods: {
    move(offset) {
      this.$emit('move', offset);
      this.$nextTick(() => {
        const controls = [...this.$el.querySelectorAll('.tm-prescription-actions button:not(:disabled)')];
        if (!this.$el.contains(document.activeElement) || document.activeElement?.disabled) controls[0]?.focus();
      });
    },
    startDrag(event) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData(this.dragType, String(this.position));
    },
    highlightDrop(event) {
      if (!this.orderGroup || !event.dataTransfer.types.includes(this.dragType)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      this.dropActive = true;
    },
    clearDrop(event) {
      if (!this.$el.contains(event.relatedTarget)) this.dropActive = false;
    },
    dropExercise(event) {
      this.dropActive = false;
      if (!this.orderGroup || !event.dataTransfer.types.includes(this.dragType)) return;
      event.preventDefault();
      const raw = event.dataTransfer.getData(this.dragType);
      const from = Number(raw);
      if (raw !== '' && Number.isInteger(from) && from >= 0 && from !== this.position) this.$emit('reorder', from);
    },
    update(field, event) {
      this.$emit('update', { [field]: event.target.value === '' ? (['distance', 'lift', 'hold', 'lower'].includes(field) ? null : '') : event.target.valueAsNumber });
    }
  }
};
</script>
