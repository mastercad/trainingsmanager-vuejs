<template>
  <div
    class="tm-search-filter"
    @focusout="leave"
    @keydown.esc.stop.prevent="close"
  >
    <span>{{ label }}</span>
    <button
      ref="trigger"
      class="tm-search-filter-trigger"
      type="button"
      :aria-expanded="open"
      :aria-label="label + ': ' + (value || placeholder)"
      @click="toggle"
    >
      <span>{{ value || placeholder }}</span>
      <b-icon
        icon="chevron-down"
        aria-hidden="true"
      />
    </button>
    <div
      v-if="open"
      class="tm-search-filter-panel"
    >
      <input
        ref="search"
        v-model="query"
        type="search"
        :placeholder="label + ' durchsuchen'"
        :aria-label="label + ' durchsuchen'"
      >
      <div
        class="tm-search-filter-options"
        role="group"
        :aria-label="label"
      >
        <button
          type="button"
          :aria-pressed="!value"
          @click="select('')"
        >
          {{ placeholder }}
        </button>
        <button
          v-for="option in filtered"
          :key="option"
          type="button"
          :aria-pressed="value === option"
          @click="select(option)"
        >
          {{ option }}
        </button>
      </div>
      <p
        v-if="!filtered.length"
        class="tm-search-filter-empty"
        role="status"
      >
        Keine Treffer
      </p>
    </div>
  </div>
</template>

<script>
import { matchesSearch } from '../shared/exerciseSearch';

export default {
  name: 'ExerciseFilter',
  props: {
    label: { type: String, required: true },
    placeholder: { type: String, required: true },
    options: { type: Array, required: true },
    value: { type: String, required: true }
  },
  emits: ['select'],
  data: () => ({ open: false, query: '' }),
  computed: {
    filtered() { return this.options.filter(option => matchesSearch(option, this.query)); }
  },
  methods: {
    toggle() {
      if (this.open) {
        this.close();
        return;
      }
      this.query = '';
      this.open = true;
      this.$nextTick(() => this.$refs.search?.focus());
    },
    close() {
      if (!this.open) return;
      this.open = false;
      this.$refs.trigger.focus();
    },
    leave(event) {
      if (!event.currentTarget.contains(event.relatedTarget)) this.open = false;
    },
    select(option) {
      this.$emit('select', option);
      this.close();
    }
  }
};
</script>
