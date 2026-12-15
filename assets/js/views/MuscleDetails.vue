<template>
  <section class="tm-card">
    <app-link
      class="tm-link"
      :to="returnPath"
    >
      Zurück zu den Übungen
    </app-link>
    <p
      v-if="loading"
      role="status"
    >
      Die Anatomieansicht wird geladen …
    </p>
    <p
      v-else-if="error"
      role="alert"
    >
      {{ error }}
    </p>
    <muscle
      v-else-if="muscle"
      :muscle="muscle"
      :technical="false"
    />
  </section>
</template>

<script>
import Muscle from '../components/Muscle.vue';
import TrainingWorkspace from '../controllers/trainingWorkspace';

export default {
  name: 'MuscleDetails',
  components: { Muscle },
  data() { return { muscle: null, loading: true, error: '' }; },
  computed: {
    returnPath() {
      const target = this.$route.query.zurueck;
      return typeof target === 'string' && /^\/uebungen(?:\?|$)/.test(target) ? target : '/uebungen';
    }
  },
  watch: {
    '$route.params.id': {
      immediate: true,
      async handler(id) {
        this.loading = true;
        this.error = '';
        try {
          const { data } = await TrainingWorkspace.muscle(id);
          if (id === this.$route.params.id) this.muscle = data;
        } catch (error) {
          if (id === this.$route.params.id) this.error = error.response?.status === 404
            ? 'Dieser Muskel wurde nicht gefunden.' : 'Die Anatomieansicht konnte nicht geladen werden.';
        } finally {
          if (id === this.$route.params.id) this.loading = false;
        }
      }
    }
  }
};
</script>
