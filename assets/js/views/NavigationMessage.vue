<template>
  <section class="tm-card tm-navigation-message">
    <h1>{{ forbidden ? 'Kein Zugriff' : 'Seite nicht gefunden' }}</h1>
    <p>{{ forbidden ? 'Dieser Bereich ist für die Verwaltung vorgesehen.' : 'Diese Adresse führt zu keiner Seite im Trainingsmanager.' }}</p>
    <app-link
      class="tm-button tm-primary"
      to="/home"
    >
      Zur Trainingsübersicht
    </app-link>
  </section>
</template>

<script>
export default {
  name: 'NavigationMessage',
  props: { forbidden: Boolean }
};
</script>
