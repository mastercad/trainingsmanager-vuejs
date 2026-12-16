<template>
  <section
    class="tm-workspace tm-profile-details"
    aria-label="Ausrüstung und Körpermaße"
  >
    <p
      v-if="loading"
      role="status"
    >
      Ausrüstung und Körpermaße werden geladen.
    </p>
    <div
      v-if="error"
      ref="error"
      tabindex="-1"
      role="alert"
    >
      <p>{{ error }}</p>
      <button
        v-if="!profile"
        type="button"
        class="tm-button tm-secondary"
        @click="load"
      >
        Erneut laden
      </button>
    </div>
    <template v-if="profile">
      <section
        id="ausruestung"
        class="tm-card"
        aria-labelledby="profile-equipment-heading"
      >
        <h2
          id="profile-equipment-heading"
          ref="ausruestung"
          tabindex="-1"
        >
          Meine Ausrüstung
        </h2>
        <p>Neue Trainingsvorschläge übernehmen deine gespeicherte Ausrüstung.</p>
        <form
          class="tm-profile-equipment"
          @submit.prevent="saveEquipment"
        >
          <exercise-filter
            label="Gerät aus dem Katalog auswählen"
            placeholder="Gerät hinzufügen"
            value=""
            :options="available"
            @select="addDevice"
          />
          <div
            class="tm-active-filters"
            aria-label="Meine ausgewählten Geräte"
          >
            <span
              v-if="!equipment.length"
              class="tm-muted"
            >Keine Geräte hinterlegt</span>
            <button
              v-for="device in selectedDevices"
              :key="device.id"
              type="button"
              class="tm-chip"
              :aria-label="device.name + ' entfernen'"
              @click="equipment = equipment.filter(id => id !== device.id)"
            >
              {{ device.name }} <b-icon
                icon="x"
                aria-hidden="true"
              />
            </button>
          </div>
          <div class="tm-item-actions tm-profile-actions">
            <button
              type="submit"
              class="tm-button tm-primary"
              :disabled="busy || !equipmentChanged"
            >
              Ausrüstung speichern
            </button>
            <span
              v-if="notice?.section === 'equipment'"
              role="status"
            >{{ notice.text }}</span>
          </div>
        </form>
      </section>

      <section
        id="koerpermasse"
        class="tm-card"
        aria-labelledby="profile-measurements-heading"
      >
        <div class="tm-sectionhead tm-profile-heading">
          <h2
            id="profile-measurements-heading"
            ref="koerpermasse"
            tabindex="-1"
          >
            Körpermaße eintragen
          </h2>
          <button
            type="button"
            class="tm-button tm-outline"
            @click="$refs.measurementHelp.showModal()"
          >
            Messanleitung
          </button>
        </div>
        <p>Ergänze die Werte, die du an diesem Tag gemessen hast.</p>
        <form
          class="tm-profile-measurements"
          @submit.prevent="saveMeasurements"
        >
          <div class="tm-profile-dates">
            <label>Messdatum<input
              v-model="selectedDate"
              type="date"
              min="1900-01-01"
              :max="today"
              required
            ></label>
            <label v-if="profile.records.length">Gespeicherte Messung öffnen
              <select
                :value="existing ? selectedDate : ''"
                @change="selectedDate = $event.target.value || today"
              >
                <option value="">Datum auswählen</option>
                <option
                  v-for="record in profile.records"
                  :key="record.date"
                  :value="record.date"
                >{{ dateLabel(record.date) }}</option>
              </select>
            </label>
          </div>
          <div class="tm-profile-measurement-groups">
            <fieldset
              v-for="group in measurementGroups"
              :key="group.label"
              class="tm-profile-measurement-group"
            >
              <legend>{{ group.label }}</legend>
              <div
                class="tm-profile-measurement-fields"
                :class="{ 'tm-profile-measurement-fields-single': group.fields.length === 1 }"
              >
                <label
                  v-for="field in group.fields"
                  :key="field.key"
                >
                  {{ field.label }} ({{ field.unit }})
                  <input
                    v-model.number="values[field.key]"
                    type="number"
                    :min="field.min"
                    :max="field.max"
                    step="0.01"
                  >
                </label>
              </div>
            </fieldset>
          </div>
          <div class="tm-item-actions tm-profile-actions">
            <button
              type="submit"
              class="tm-button tm-primary"
              :disabled="busy"
            >
              Körpermaße speichern
            </button>
            <button
              v-if="existing"
              type="button"
              class="tm-button tm-outline"
              :disabled="busy"
              @click="$refs.deleteDialog.showModal()"
            >
              Eintrag löschen
            </button>
            <span
              v-if="notice?.section === 'measurements'"
              role="status"
            >{{ notice.text }}</span>
          </div>
        </form>
        <dialog
          ref="measurementHelp"
          class="tm-card tm-plan-dialog tm-profile-help"
          aria-labelledby="profile-measurement-help"
        >
          <h2 id="profile-measurement-help">
            So misst du vergleichbar
          </h2>
          <dl>
            <template
              v-for="([label, , , , hint], key) in profile.fields"
              :key="key"
            >
              <dt>{{ label }}</dt>
              <dd>{{ hint }}</dd>
            </template>
          </dl>
          <button
            type="button"
            class="tm-button tm-secondary"
            autofocus
            @click="$refs.measurementHelp.close()"
          >
            Schließen
          </button>
        </dialog>
        <dialog
          ref="deleteDialog"
          class="tm-card tm-plan-dialog"
          aria-label="Messung löschen"
        >
          <p>Messung vom {{ dateLabel(selectedDate) }} löschen?</p>
          <div class="tm-item-actions">
            <button
              type="button"
              class="tm-button tm-secondary"
              @click="$refs.deleteDialog.close()"
            >
              Abbrechen
            </button>
            <button
              type="button"
              class="tm-button tm-primary"
              @click="deleteMeasurements"
            >
              Messung löschen
            </button>
          </div>
        </dialog>
      </section>
      <body-measurement-history
        :fields="profile.fields"
        :records="profile.records"
        editable-here
      />
    </template>
  </section>
</template>

<script>
import ExerciseFilter from './ExerciseFilter.vue';
import BodyMeasurementHistory from './BodyMeasurementHistory.vue';
import TrainingProfile from '../controllers/trainingProfile';
import { localTrainingDate } from '../shared/trainingBlocks';

export default {
  components: { ExerciseFilter, BodyMeasurementHistory },
  data: () => ({
    profile: null, equipment: [], selectedDate: localTrainingDate(Date.now()), values: {},
    loading: true, busy: false, error: '', notice: null
  }),
  computed: {
    today() { return localTrainingDate(Date.now()); },
    available() { return this.profile.devices.filter(device => !this.equipment.includes(device.id)).map(device => device.name); },
    selectedDevices() { return this.profile.devices.filter(device => this.equipment.includes(device.id)); },
    equipmentChanged() {
      const saved = this.profile.equipment;
      return this.equipment.length !== saved.length || this.equipment.some(id => !saved.includes(id));
    },
    measurementGroups() {
      const groups = [
        ['Körpergewicht', ['weight']],
        ['Rumpf', ['chest', 'waist', 'hip']],
        ['Oberarme', ['upperArmLeft', 'upperArmRight']],
        ['Beine', ['thighLeft', 'thighRight', 'calfLeft', 'calfRight']]
      ];
      return groups.map(([label, keys]) => ({
        label,
        fields: keys.filter(key => this.profile.fields[key]).map(key => {
          const [label, unit, min, max] = this.profile.fields[key];
          return { key, label, unit, min, max };
        })
      })).filter(group => group.fields.length);
    },
    existing() { return this.profile?.records.find(record => record.date === this.selectedDate); }
  },
  watch: {
    selectedDate() { this.values = { ...this.existing?.values }; },
    error(message) { if (message) this.$nextTick(() => this.$refs.error?.focus()); }
  },
  mounted() { this.load(); },
  methods: {
    async load() {
      this.loading = true;
      this.error = '';
      try {
        this.profile = (await TrainingProfile.load()).data;
        this.equipment = [...this.profile.equipment];
        this.values = { ...this.existing?.values };
        this.$nextTick(() => this.$refs[this.$route.query.bereich]?.focus());
      } catch {
        this.error = 'Die Profildaten konnten nicht geladen werden.';
      } finally {
        this.loading = false;
      }
    },
    dateLabel(date) { return new Date(date + 'T12:00:00').toLocaleDateString('de-DE'); },
    addDevice(name) {
      const device = this.profile.devices.find(entry => entry.name === name);
      if (device && !this.equipment.includes(device.id)) this.equipment = [...this.equipment, device.id];
    },
    async save(request, section, text) {
      this.busy = true;
      this.error = '';
      this.notice = null;
      try {
        this.profile = (await request()).data;
        this.notice = { section, text };
      } catch {
        this.error = 'Die Änderung konnte nicht gespeichert werden. Prüfe deine Eingaben und versuche es erneut.';
      } finally {
        this.busy = false;
      }
    },
    saveEquipment() {
      return this.save(() => TrainingProfile.saveEquipment(this.equipment), 'equipment', 'Ausrüstung gespeichert.');
    },
    saveMeasurements() {
      const values = Object.fromEntries(Object.entries(this.values).filter(([, value]) => Number.isFinite(value)));
      if (!Object.keys(this.profile.fields).some(key => Number.isFinite(values[key]))) {
        this.error = 'Trage mindestens einen Messwert ein.';
        return;
      }
      return this.save(() => TrainingProfile.saveMeasurements(this.selectedDate, values), 'measurements', 'Körpermaße gespeichert.');
    },
    async deleteMeasurements() {
      this.$refs.deleteDialog.close();
      await this.save(() => TrainingProfile.deleteMeasurements(this.selectedDate), 'measurements', 'Messung gelöscht.');
      if (!this.error) this.values = {};
    }
  }
};
</script>
