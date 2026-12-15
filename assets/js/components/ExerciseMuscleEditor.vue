<template>
  <section class="exercise-editor-section card">
    <div class="card-body">
      <h2 class="exercise-editor-media-heading">
        Muskelbeanspruchung
      </h2>
      <p
        v-if="message"
        role="alert"
      >
        {{ message }}
      </p>
      <exercise-muscle-loads
        :muscles="ratings"
        :loading="loading"
      />
      <form
        class="tm-muscle-editor-fields"
        @submit.prevent="save"
      >
        <label>Muskel
          <select
            v-model="selected"
            class="custom-select"
            @change="selectRating"
          >
            <option value="">Muskel auswählen</option>
            <option
              v-for="muscle in muscles"
              :key="muscle.id"
              :value="muscle.id"
            >{{ muscle.name }}</option>
          </select>
        </label>
        <label>Beanspruchung
          <select
            v-model="level"
            class="custom-select"
          >
            <option
              v-for="(label, value) in levels"
              :key="value"
              :value="value"
            >{{ label }}</option>
          </select>
        </label>
        <button
          type="submit"
          class="btn btn-primary"
          :disabled="busy || loading || !selected"
        >
          Zuordnung speichern
        </button>
        <button
          v-if="ratings.some(rating => rating.id === selected)"
          type="button"
          class="btn btn-outline-primary"
          :disabled="busy"
          @click="remove"
        >
          Zuordnung entfernen
        </button>
      </form>
    </div>
  </section>
</template>

<script>
import ExerciseMuscleLoads from './ExerciseMuscleLoads.vue';
import TrainingWorkspace from '../controllers/trainingWorkspace';
import { muscleLevels } from '../shared/muscleLoad';

export default {
  name: 'ExerciseMuscleEditor',
  components: { ExerciseMuscleLoads },
  props: { exerciseId: { type: Number, required: true } },
  data() { return { ratings: [], selected: '', level: 'primary', levels: muscleLevels, message: '', loading: true, busy: false }; },
  computed: {
    muscles() {
      return [...(this.$store.getters['muscles/muscles'] ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'de'));
    }
  },
  async created() {
    try {
      const { data } = await TrainingWorkspace.exerciseMuscles(this.exerciseId);
      this.ratings = data;
    } catch {
      this.message = 'Die vorhandenen Zuordnungen konnten nicht geladen werden.';
    } finally {
      this.loading = false;
    }
  },
  methods: {
    selectRating() {
      this.level = this.ratings.find(rating => rating.id === this.selected)?.level ?? 'primary';
    },
    save() {
      return this.change(() => TrainingWorkspace.saveMuscleLoad(this.exerciseId, this.selected, this.level));
    },
    remove() {
      return this.change(() => TrainingWorkspace.removeMuscleLoad(this.exerciseId, this.selected));
    },
    async change(request) {
      this.busy = true;
      this.message = '';
      try {
        const { data } = await request();
        this.ratings = data;
        this.selectRating();
      } catch {
        this.message = 'Die Zuordnung konnte nicht gespeichert werden.';
      } finally {
        this.busy = false;
      }
    }
  }
};
</script>
