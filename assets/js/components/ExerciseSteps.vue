<template>
  <section
    v-if="steps.length"
    class="exercise-instructions-gallery exercise-instructions-steps"
  >
    <h2>Schritt für Schritt</h2>
    <ol>
      <li
        v-for="(step, index) in steps"
        :key="step.src"
      >
        <figure>
          <img
            :src="step.src"
            :alt="exerciseName + ' – ' + step.caption"
            loading="lazy"
          >
          <figcaption>
            <strong>{{ index + 1 }}. {{ step.caption }}</strong>
            <p v-if="step.instruction">
              {{ step.instruction }}
            </p>
          </figcaption>
        </figure>
      </li>
    </ol>
  </section>
</template>

<script>
export default {
  name: "ExerciseSteps",
  props: {
    steps: { type: Array, required: true },
    exerciseName: { type: String, required: true }
  }
};
</script>
