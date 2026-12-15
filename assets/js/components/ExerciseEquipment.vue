<template>
  <div
    v-if="required.length || interchangeable.length || optional.length || settings.length || alternatives.length"
    class="tm-exercise-equipment"
  >
    <dl v-if="required.length || interchangeable.length || optional.length">
      <template v-if="required.length">
        <dt>Benötigt</dt><dd>{{ required.join(', ') }}</dd>
      </template>
      <template v-if="interchangeable.length">
        <dt>Eines dieser Geräte genügt</dt><dd>{{ interchangeable.join(' oder ') }}</dd>
      </template>
      <template v-if="optional.length">
        <dt>Optional</dt><dd>{{ optional.join(', ') }}</dd>
      </template>
    </dl>
    <details v-if="settings.length">
      <summary>Gerät einstellen</summary>
      <dl>
        <template
          v-for="setting in settings"
          :key="setting.device + setting.name"
        >
          <dt>{{ setting.device }} · {{ setting.name }}</dt><dd>{{ setting.value }}</dd>
        </template>
      </dl>
    </details>
    <details v-if="alternatives.length">
      <summary>Passende Übungen mit anderer Ausrüstung</summary>
      <ul>
        <li
          v-for="alternative in alternatives"
          :key="alternative.id"
        >
          <app-link :to="{ path: '/uebungen', query: { suche: alternative.name, variante: '1', ...(unit ? { unit } : {}) } }">
            {{ alternative.name }}
          </app-link>
          <span> · {{ alternative.equipment }}</span>
        </li>
      </ul>
    </details>
  </div>
</template>

<script>
export default {
  name: 'ExerciseEquipment',
  props: {
    interchangeable: { type: Array, default: () => [] },
    required: { type: Array, default: () => [] },
    optional: { type: Array, default: () => [] },
    settings: { type: Array, default: () => [] },
    alternatives: { type: Array, default: () => [] },
    unit: { type: String, default: '' }
  }
};
</script>
