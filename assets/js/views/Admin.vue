<template>
  <section
    class="tm-legacy"
    :class="{ 'tm-account-page': ['/login', '/register', '/passwort-vergessen', '/passwort-neu'].includes($route.path) }"
  >
    <router-view />
  </section>
</template>

<script>
export default {
  name: 'AdminView'
}
</script>
