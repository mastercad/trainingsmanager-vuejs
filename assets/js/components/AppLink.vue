<template>
  <router-link
    v-slot="{ href, navigate, isExactActive }"
    :to="to"
    custom
  >
    <a
      :href="href"
      :aria-current="isExactActive ? 'page' : null"
      @click="navigate"
    >
      <slot />
    </a>
  </router-link>
</template>

<script>
export default {
  name: 'AppLink',
  props: {
    to: { type: [String, Object], required: true }
  }
};
</script>
