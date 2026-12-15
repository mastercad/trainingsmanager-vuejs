<template>
  <div
    v-if="loading || failed || empty"
    class="tm-card tm-record-status"
  >
    <p
      v-if="loading"
      role="status"
    >
      Die Liste wird geladen …
    </p>
    <template v-else-if="failed">
      <p role="alert">
        {{ empty ? 'Die Liste konnte nicht geladen werden.' : 'Die Änderung konnte nicht gespeichert werden.' }}
      </p>
      <button
        v-if="empty"
        class="tm-button tm-secondary"
        type="button"
        @click="$emit('retry')"
      >
        Erneut versuchen
      </button>
    </template>
    <p
      v-else
      role="status"
    >
      {{ emptyMessage }}
    </p>
  </div>
</template>

<script>
export default {
  name: 'RecordStatus',
  props: {
    loading: Boolean,
    failed: Boolean,
    empty: Boolean,
    emptyMessage: { type: String, required: true }
  },
  emits: ['retry']
};
</script>
