<template>
  <div class="w-100">
    <div class="row">
      <div class="col-md-12">
        <h1
          id="muscle_name"
        >
          {{ displayName }}
        </h1>
      </div>
    </div>
    <figure
      v-if="anatomy"
      class="tm-anatomy"
    >
      <div class="tm-anatomy-image">
        <img
          :src="'/images/content/anatomy/' + anatomy.side + '.webp'"
          :alt="anatomy.side === 'anterior' ? 'Muskeln von vorne' : 'Muskeln von hinten'"
        >
        <span
          class="tm-anatomy-marker"
          :style="{ left: anatomy.x + '%', top: anatomy.y + '%' }"
          aria-hidden="true"
        />
      </div>
      <figcaption>
        <strong>{{ anatomy.location }}</strong>
        <p v-if="displayName !== origMuscle.name">
          {{ origMuscle.name }}
        </p>
        <small>Markiert ist die ungefähre Körperregion. Tief liegende Muskeln sind in der Übersicht nicht immer einzeln sichtbar.</small>
        <a
          href="https://commons.wikimedia.org/wiki/File:1105_Anterior_and_Posterior_Views_of_Muscles.jpg"
          target="_blank"
          rel="noopener"
        >OpenStax · CC BY 4.0</a>
      </figcaption>
    </figure>
    <p v-else>
      Für diesen Muskel ist noch keine Körperregion hinterlegt.
    </p>
    <details v-if="technical">
      <summary>SEO-Link</summary>
      <p id="muscle_seo_link">
        {{ origMuscle.seoLink }}
      </p>
    </details>
  </div>
</template>

<script>
import { muscleAnatomy } from "../shared/muscleAnatomy";

const commonMuscleNames = {
  'Pectoralis major': 'Großer Brustmuskel',
  'Pectoralis minor': 'Kleiner Brustmuskel',
  'Latissimus dorsi': 'Breiter Rückenmuskel',
  'Gluteus maximus': 'Großer Gesäßmuskel',
  'Gluteus medius': 'Mittlerer Gesäßmuskel',
  'Rectus abdominis': 'Gerader Bauchmuskel',
  'Rectus femoris': 'Gerader Oberschenkelmuskel',
  'Tibialis anterior': 'Vorderer Schienbeinmuskel',
  'Diaphragma': 'Zwerchfell'
};

export default {
  name: "MuscleView",
  alias: "muscle",
  props: {
    technical: { type: Boolean, default: true },
    muscle: {
      required: true,
      type: Object
    }
  },
  data() {
    return {
      origMuscle: this.muscle
    }
  },
  computed: {
    anatomy() { return muscleAnatomy(this.origMuscle); },
    displayName() { return this.technical ? this.origMuscle.name : commonMuscleNames[this.origMuscle.name] ?? this.origMuscle.name; }
  }
};
</script>
