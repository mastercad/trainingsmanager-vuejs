<template>
  <article class="exercise-instructions">
    <h1 id="exercise_name">
      {{ exercise.name }}
    </h1>
    <div class="exercise-instructions-body">
      <figure
        v-if="preview && !previewFailed && !steps.length"
        class="exercise-instructions-preview"
      >
        <img
          :alt="'Vorschau zu ' + exercise.name"
          :src="preview"
          @error="previewFailed = true"
        >
      </figure>
      <div>
        <h2>Ausführung</h2>
        <p>{{ exercise.description || 'Für diese Übung ist noch keine Anleitung hinterlegt.' }}</p>
        <template v-if="exercise.specialFeatures">
          <h2>Worauf du achten solltest</h2>
          <p>{{ exercise.specialFeatures }}</p>
        </template>
      </div>
    </div>
    <exercise-muscle-loads
      v-if="muscleLoads"
      v-bind="muscleLoads"
    />
    <exercise-steps
      :steps="steps"
      :exercise-name="exercise.name"
    />
    <p
      v-if="!steps.length && isImagesLoading"
      role="status"
    >
      Übungsbilder werden geladen …
    </p>
    <section
      v-else-if="!steps.length && cleanedImages.length"
      id="previews"
      class="exercise-instructions-gallery"
    >
      <h2>Weitere Übungsbilder</h2>
      <ul>
        <li
          v-for="(image, index) in cleanedImages"
          :key="image"
        >
          <img
            :src="image"
            :alt="exercise.name + ', Bild ' + (index + 2)"
            loading="lazy"
          >
        </li>
      </ul>
    </section>
  </article>
</template>

<script>
import ExerciseMuscleLoads from "./ExerciseMuscleLoads.vue";
import ExerciseSteps from "./ExerciseSteps.vue";
import { exercisePreview, exerciseSteps } from "../shared/exerciseMedia";

export default {
  name: 'ExerciseView',
  components: { ExerciseSteps, ExerciseMuscleLoads },
  props: {
    muscleLoads: { type: Object, default: null },
    exercise: {
      required: true,
      type: Object
    }
  },
  data() {
    return { previewFailed: false };
  },
  computed: {
    preview() {
      return exercisePreview(this.exercise);
    },
    steps() {
      return exerciseSteps(this.exercise);
    },
    exerciseImages() {
      return this.$store.getters["exercises/exerciseImages"];
    },
    isImagesLoading() {
      return this.$store.getters["exercises/isImagesLoading"];
    },
    cleanedImages() {
      if(this.isImagesLoading) {
        return [];
      }

      let cleanedImages = [];
      for(let imagePosition in this.exerciseImages) {
        let image = this.exerciseImages[imagePosition];
        if (this.extractFileName(image) !== this.exercise.previewPicturePath) {
          cleanedImages.push(image);
        }
      }

      return cleanedImages;
    }
  },
  created() {
    if (!this.steps.length) this.$store.dispatch("exercises/loadImages", this.exercise.id);
  },
  methods: {
    extractFileName(fileName) {
      return fileName.split('/').reverse()[0];
    }
  }
};
</script>
