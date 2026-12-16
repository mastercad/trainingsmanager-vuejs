<template>
  <b-container
    fluid
    class="exercise-editor"
  >
    <h1>{{ isGenericId(origExercise.id) ? 'Übung anlegen' : 'Übung bearbeiten' }}</h1>
    <section
      class="tm-card exercise-editor-section"
      aria-label="Sichtbarkeit"
    >
      <label class="tm-check">
        <input
          v-model="origExercise.catalogSelectable"
          type="checkbox"
        >
        In der Übungsbibliothek anzeigen
      </label>
      <label>Leichtere Variante
        <select
          v-model="origExercise.easierVariant"
          class="form-control"
        >
          <option :value="null">Keine Variante zugeordnet</option>
          <option
            v-for="candidate in variantChoices"
            :key="candidate.id"
            :value="'/api/exercises/' + candidate.id"
          >{{ candidate.name }}</option>
        </select>
      </label>
      <label
        v-for="link in origExercise.exerciseXDevices"
        :key="link.device?.id || link.device"
        class="tm-check"
      >
        <input
          v-model="link.optionalEquipment"
          type="checkbox"
        >
        {{ link.device?.name || 'Gerät' }} ist optional
      </label>
      <p>Für die Freigabe braucht die Übung eine Anleitung, ein Vorschaubild, eine Trainingsform und eine Angabe zur Ausrüstung.</p>
      <p
        v-if="publicationMissing.length"
        role="status"
      >
        Für die Freigabe fehlt: {{ publicationMissing.join(', ') }}.
      </p>
      <p
        v-if="saveError"
        role="alert"
      >
        {{ saveError }}
      </p>
    </section>
    <b-card
      bg-variant="light"
      class="exercise-editor-section"
    >
      <b-form-group
        label-cols-lg="2"
        label="Ausführung"
        label-size="lg"
        label-class="font-weight-bold pt-0"
        class="mb-0"
      >
        <b-row>
          <b-col sm="3">
            <label :for="'exercise_name'">Name der Übung</label>
          </b-col>
          <b-col sm="9">
            <b-form-input
              id="exercise_name"
              v-model="origExercise.name"
              type="text"
              placeholder="Name der Übung"
              class="form-control"
              required
            />
          </b-col>
        </b-row>

        <b-row>
          <b-col sm="3">
            <label :for="'exercise_description'">Anleitung</label>
          </b-col>
          <b-col sm="9">
            <b-form-textarea
              id="exercise_description"
              v-model="origExercise.description"
              type="text"
              placeholder="Beschreibe die Ausführung"
              class="form-control"
              required
              rows="3"
              max-rows="6"
            />
          </b-col>
        </b-row>

        <b-row>
          <b-col sm="3">
            <label :for="'exercise_special_features'">Hinweise</label>
          </b-col>
          <b-col sm="9">
            <b-form-textarea
              id="exercise_special_features"
              v-model="origExercise.specialFeatures"
              type="text"
              placeholder="Worauf sollte man achten?"
              class="form-control"
              required
              rows="3"
              max-rows="6"
            />
          </b-col>
        </b-row>
        <details class="exercise-editor-advanced">
          <summary>Link und Vorschaubild</summary>
          <b-row>
            <b-col sm="3">
              <label :for="'exercise_seo_link'">SEO-Link</label>
            </b-col>
            <b-col sm="9">
              <b-form-input
                id="exercise_seo_link"
                v-model="origExercise.seoLink"
                type="text"
                placeholder="Wird automatisch erstellt"
                class="form-control"
                required
              />
            </b-col>
          </b-row>

          <b-row>
            <b-col sm="3">
              <label :for="'exercise_preview_picture_path'">Dateiname des Vorschaubilds</label>
            </b-col>
            <b-col sm="9">
              <b-form-input
                id="exercise_preview_picture_path"
                v-model="origExercise.previewPicturePath"
                type="text"
                placeholder="Dateiname"
                class="form-control"
                required
              />
            </b-col>
          </b-row>
        </details>
      </b-form-group>
    </b-card>

    <b-card
      bg-variant="light"
      class="exercise-editor-section"
    >
      <b-form-group
        label-cols-lg="6"
        label="Übungstyp"
        label-size="lg"
        label-class="font-weight-bold pt-0"
        class="mb-0"
      >
        <b-col sm="9">
          <b-dropdown
            id="exercise_type"
            split-variant="outline-primary"
            variant="primary"
            class="m-md-2"
            :text="origExercise.exerciseXExerciseType[0] && origExercise.exerciseXExerciseType[0].exerciseType ? origExercise.exerciseXExerciseType[0].exerciseType.name : 'Keine Auswahl'"
          >
            <b-dropdown-item
              :id="'exercise_type_null'"
              :key="'exercise_type_null'"
              :active="undefined === origExercise.exerciseXExerciseType[0] || 0 === origExercise.exerciseXExerciseType[0].length"
              @click="saveExerciseTypeSelection(null)"
            >
              Keine Auswahl
            </b-dropdown-item>

            <b-dropdown-item
              v-for="possibleExerciseType in exerciseTypes"
              :id="'exercise_type_'+possibleExerciseType.id"
              :key="'exercise_type_'+possibleExerciseType.id"
              :active="origExercise.exerciseXExerciseType[0] && origExercise.exerciseXExerciseType[0].exerciseType && origExercise.exerciseXExerciseType[0].exerciseType.id == possibleExerciseType.id"
              @click="saveExerciseTypeSelection(possibleExerciseType)"
            >
              {{ possibleExerciseType.name }}
            </b-dropdown-item>
          </b-dropdown>
        </b-col>
      </b-form-group>
    </b-card>

    <options-for-edit
      type="exercise"
      :possible-options="possibleExerciseOptions"
      :current-options="exercise.exerciseXExerciseOptions"
      :identifier="exercise.id"
      heading="Startwerte für die Übung"
      description="Hinterlegte Zahlen werden beim Hinzufügen der Übung als Vorschlag übernommen. Im Training können sie angepasst werden."
    />

    <b-card
      bg-variant="light"
      class="exercise-editor-section"
    >
      <b-form-group
        label-cols-lg="6"
        label="Gerät"
        label-size="lg"
        label-class="font-weight-bold pt-0"
        class="mb-0"
      >
        <b-col sm="9">
          <b-dropdown
            id="device"
            split-variant="outline-primary"
            variant="primary"
            class="m-md-2"
            text="Gerät hinzufügen"
          >
            <b-dropdown-item
              v-for="possibleDevice in devices"
              :id="'device_'+possibleDevice.id"
              :key="'device_'+possibleDevice.id"
              :disabled="origExercise.exerciseXDevices.some(link => link.device?.id === possibleDevice.id)"
              @click="saveDeviceSelection(possibleDevice)"
            >
              {{ possibleDevice.name }}
            </b-dropdown-item>
          </b-dropdown>
        </b-col>
      </b-form-group>
    </b-card>

    <fieldset
      v-if="origExercise.exerciseXDevices.length"
      class="exercise-editor-section tm-card"
    >
      <legend>Ausrüstung für die Übung</legend>
      <p>Bei als Alternative markierten Geräten genügt eines. Erforderliche Hilfsmittel kommen hinzu.</p>
      <div
        v-for="(link, index) in origExercise.exerciseXDevices"
        :key="link.device?.id || index"
        class="tm-fields"
      >
        <label>{{ link.device?.name }}
          <select
            :value="link.optionalEquipment ? 'optional' : link.alternativeEquipment ? 'alternative' : 'required'"
            @change="setEquipmentRole(link, $event.target.value)"
          >
            <option value="required">Erforderlich</option>
            <option value="optional">Optional</option>
            <option value="alternative">Eines dieser Geräte genügt</option>
          </select>
        </label>
        <button
          type="button"
          class="tm-link"
          @click="origExercise.exerciseXDevices.splice(index, 1)"
        >
          Gerät entfernen
        </button>
      </div>
    </fieldset>

    <options-for-edit
      type="device"
      :possible-options="possibleDeviceOptions"
      :current-options="origExercise.exerciseXDeviceOptions"
      :additional-options="origExercise.exerciseXDevices.flatMap(link => link.device?.deviceXDeviceOptions || [])"
      :identifier="origExercise.id"
      heading="Gerät für diese Übung einstellen"
      description="Für das Laufband kannst du hier Geschwindigkeit und Steigung als Startwerte hinterlegen."
    />

    <b-card class="exercise-editor-section">
      <h2>Varianten und Bewegungsart</h2>
      <label>Ausgangsposition
        <select
          v-model="origExercise.setupPosition"
          class="custom-select"
        >
          <option :value="null">Noch keine Angabe</option>
          <option value="standing">Im Stehen</option>
          <option value="floor">Auf dem Boden</option>
          <option value="seated">Im Sitzen</option>
          <option value="bench">An oder auf einer Bank</option>
          <option value="supported">Im Stütz oder am Gerät</option>
          <option value="flexible">Position frei wählbar</option>
        </select>
      </label>
      <label>Für den begleiteten Einstieg empfehlen
        <select
          v-model="origExercise.beginnerGoal"
          class="custom-select"
        >
          <option :value="null">Keinem Einstiegsziel zugeordnet</option>
          <option value="strength">Kraft für den Alltag</option>
          <option value="endurance">Bei Bewegung länger durchhalten</option>
          <option value="mobility">Mich leichter bewegen können</option>
        </select>
      </label>
      <exercise-goal-presets
        :presets="origExercise.prescriptions ?? {}"
        @update="origExercise.prescriptions = $event"
      />
      <label class="tm-check"><input
        v-model="origExercise.targetPerSide"
        type="checkbox"
      >
        Die Vorgabe gilt pro Seite
      </label>
      <label for="exercise-movement-pattern">Bewegungsmuster</label>
      <select
        id="exercise-movement-pattern"
        v-model="origExercise.movementPattern"
        class="custom-select"
        :disabled="movementsLoading || !!movementsLoadError"
      >
        <option :value="null">
          Ohne Zuordnung
        </option>
        <option
          v-for="option in movementOptions"
          :key="option.value"
          :value="option.value"
        >
          {{ option.label }}
        </option>
      </select>
      <p
        v-if="movementsLoading"
        role="status"
      >
        Bewegungsmuster werden geladen.
      </p>
      <p
        v-if="movementsLoadError"
        role="alert"
      >
        {{ movementsLoadError }}
      </p>
      <button
        type="button"
        class="tm-link"
        :disabled="movementsLoading"
        @click="openMovements"
      >
        Bewegungsmuster verwalten
      </button>
      <dialog
        ref="movementDialog"
        class="tm-card"
        aria-labelledby="movement-dialog-title"
      >
        <h2 id="movement-dialog-title">
          Bewegungsmuster verwalten
        </h2>
        <div>
          <label for="movement-record">Bewegungsmuster auswählen</label>
          <select
            id="movement-record"
            v-model="movementRecord"
            class="custom-select"
            :disabled="movementSaving"
            @change="selectMovementRecord"
          >
            <option value="">
              Neues Bewegungsmuster
            </option>
            <option
              v-for="option in movementOptions"
              :key="option.value"
              :value="option.value"
            >
              {{ option.label }}
            </option>
          </select>
          <label for="movement-label">Bezeichnung</label>
          <input
            id="movement-label"
            v-model="movementName"
            class="form-control"
            maxlength="80"
            required
            :disabled="movementSaving"
          >
          <p
            v-if="movementError"
            role="alert"
          >
            {{ movementError }}
          </p>
          <button
            type="button"
            class="tm-primary"
            :disabled="movementSaving || !movementName.trim()"
            @click="saveMovement"
          >
            Bewegungsmuster speichern
          </button>
          <button
            type="button"
            class="tm-link"
            :disabled="movementSaving"
            @click="$refs.movementDialog.close()"
          >
            Schließen
          </button>
        </div>
      </dialog>
    </b-card>

    <details class="exercise-editor-section tm-card">
      <summary>Vorschau für den Trainingsnutzer</summary>
      <h2>{{ origExercise.name }}</h2>
      <p>{{ origExercise.description }}</p>
      <p>{{ origExercise.specialFeatures }}</p>
      <p v-if="origExercise.exerciseXDevices.length">
        Gerät · {{ origExercise.exerciseXDevices.map(link => link.device?.name).filter(Boolean).join(', ') }}
      </p>
      <img
        v-if="steps[0]"
        class="exercise-card-preview"
        :src="steps[0].src"
        :alt="origExercise.name"
      >
    </details>

    <exercise-muscle-editor
      v-if="isValidId(origExercise.id)"
      :exercise-id="Number(origExercise.id)"
    />

    <b-card
      bg-variant="light"
      class="exercise-editor-section"
    >
      <h2 class="exercise-editor-media-heading">
        Übungsbilder
      </h2>
      <exercise-steps
        :steps="steps"
        :exercise-name="origExercise.name"
      />
      <div
        class="exercise-editor-upload"
        @dragover.prevent
        @drop.prevent="selectFiles($event.dataTransfer.files)"
      >
        <label for="exercise-image-upload">Weitere Bilder hinzufügen</label>
        <input
          id="exercise-image-upload"
          type="file"
          multiple
          accept="image/*"
          :name="uploadFieldName"
          :disabled="isSaving"
          @change="selectFiles($event.target.files)"
        >
        <small>Bilder hier ablegen oder über die Dateiauswahl hinzufügen.</small>
        <p
          v-if="isSaving"
          role="status"
        >
          {{ fileCount }} Bilder werden hochgeladen …
        </p>
        <p
          v-if="isFailed"
          role="alert"
        >
          Die Bilder konnten nicht hochgeladen werden.
        </p>
      </div>
    </b-card>

    <div
      v-if="exerciseImages"
      id="previews"
      class="row"
    >
      <div
        v-for="(image, key) in cleanedImages"
        :key="key"
        class="col-3 mt-2 shadow p-2 mb-3 bg-white rounded"
      >
        <img
          class="img-thumbnail"
          :src="image"
          :alt="image"
        >
        <button
          type="button"
          class="btn btn-primary"
          @click="deleteExerciseImage(key)"
        >
          Löschen
        </button>
      </div>
    </div>

    <b-card-group
      deck
      bg-variant="light"
      class="mt-2"
    >
      <b-card
        v-if="isValidId(origExercise.id)"
        class="exercise-editor-section"
      >
        <button
          v-if="isValidId(origExercise.id)"
          :disabled="!origExercise.name.trim() || Boolean(publicationMissing.length)"
          type="button"
          class="btn btn-primary"
          @click="updateExercise()"
        >
          Änderungen speichern
        </button>
      </b-card>

      <b-card
        v-if="isGenericId(origExercise.id)"
        class="exercise-editor-section"
      >
        <button
          :disabled="!origExercise.name.trim() || Boolean(publicationMissing.length)"
          type="button"
          class="btn btn-primary"
          @click="createExercise()"
        >
          Anlegen
        </button>
      </b-card>

      <b-card class="exercise-editor-section">
        <button
          type="button"
          class="btn btn-primary"
          @click="deleteExercise()"
        >
          Löschen
        </button>
      </b-card>
    </b-card-group>
  </b-container>
</template>

<script>
import { upload } from '../controllers/exercise-file-upload-service.js';
import ExerciseGoalPresets from './ExerciseGoalPresets.vue';
import ExerciseMuscleEditor from './ExerciseMuscleEditor.vue';
import ExerciseSteps from './ExerciseSteps.vue';
import axios from 'axios';
import { exerciseSteps } from '../shared/exerciseMedia';
import OptionsForEdit from './OptionsForEdit.vue';

const STATUS_INITIAL = 0, STATUS_SAVING = 1, STATUS_SUCCESS = 2, STATUS_FAILED = 3;

export default {
  name: 'ExerciseEditView',
  components: {
    ExerciseGoalPresets,
    OptionsForEdit,
    ExerciseSteps,
    ExerciseMuscleEditor
  },
  props: {
    possibleDeviceOptions: {
      type: Array,
      required: true
    },
    possibleExerciseOptions: {
      type: Array,
      required: true
    },
    exercise: {
      type: Object,
      required: true
    }
  },
  data() {
    return {
      movementOptions: [],
      movementsLoading: false,
      movementsLoadError: '',
      movementSaving: false,
      movementError: '',
      movementRecord: '',
      movementName: '',
      uploadedFiles: [],
      saveError: '',
      uploadError: null,
      currentStatus: null,
      uploadFieldName: 'exerciseImage',
      previewPictureKey: null,
      fileCount: 0,
      origExercise: this.exercise
    }
  },
  computed: {
    variantChoices() {
      return (this.$store.getters['exercises/exercises'] ?? []).filter(exercise => exercise.catalogSelectable && exercise.id !== this.origExercise.id);
    },
    publicationMissing() {
      if (!this.origExercise.catalogSelectable) return [];
      const { description, previewPicturePath, exerciseXExerciseType, exerciseXDevices } = this.origExercise;
      const types = exerciseXExerciseType?.map(link => link.exerciseType?.name) ?? [];
      return [
        !description?.trim() && 'Anleitung',
        !previewPicturePath?.trim() && 'Vorschaubild',
        !types.length && 'Trainingsform',
        !exerciseXDevices?.length && !types.some(type => ['Eigengewicht', 'Calisthenics'].includes(type)) && 'Ausrüstung'
      ].filter(Boolean);
    },
    steps() {
      return exerciseSteps(this.origExercise);
    },
    isInitial() {
      return this.currentStatus === STATUS_INITIAL;
    },
    isSaving() {
      return this.currentStatus === STATUS_SAVING;
    },
    isSuccess() {
      return this.currentStatus === STATUS_SUCCESS;
    },
    isFailed() {
      return this.currentStatus === STATUS_FAILED;
    },
    exerciseImages() {
      return this.$store.getters["exercises/exerciseImages"];
    },
    devices() {
      return this.$store.getters["devices/devices"];
    },
    exerciseTypes() {
      return this.$store.getters["exerciseTypes/exerciseTypes"];
    },
    cleanedImages() {
      if(this.isImagesLoading) {
        return [];
      }

      let cleanedImages = [];
      for(let imagePosition in this.exerciseImages) {
        let image = this.exerciseImages[imagePosition];
        if (this.extractFileName(image) !== this.exercise.previewPicturePath) {
          cleanedImages.push(image);
        }
      }

      return cleanedImages;
    }
  },
  created() {
    this.loadMovements();
    this.$store.dispatch("exercises/loadImages", this.origExercise.id);
    this.$store.dispatch("devices/findAll");
    this.$store.dispatch("exerciseTypes/findAll");
  },
  mounted() {
    this.reset();
  },
  beforeDestroy() {
    console.log("BEFORE DESTROY!");
    console.log(this.exercise);
  },
  methods: {
    async loadMovements() {
      this.movementsLoading = true;
      this.movementsLoadError = '';
      try {
        this.movementOptions = (await axios.get('/api/movement-patterns')).data;
      } catch {
        this.movementsLoadError = 'Bewegungsmuster konnten nicht geladen werden.';
      } finally {
        this.movementsLoading = false;
      }
    },
    async openMovements() {
      if (this.movementsLoadError) await this.loadMovements();
      if (this.movementsLoadError) return;
      this.movementRecord = this.origExercise.movementPattern ?? '';
      this.selectMovementRecord();
      this.$refs.movementDialog.showModal();
    },
    selectMovementRecord() {
      this.movementName = this.movementOptions.find(option => option.value === this.movementRecord)?.label ?? '';
      this.movementError = '';
    },
    async saveMovement() {
      this.movementSaving = true;
      this.movementError = '';
      try {
        const payload = { label: this.movementName };
        const response = this.movementRecord
          ? await axios.patch('/api/movement-patterns/' + this.movementRecord, payload)
          : await axios.post('/api/movement-patterns', payload);
        const saved = response.data;
        this.movementOptions = [...this.movementOptions.filter(option => option.value !== saved.value), saved]
          .sort((a, b) => a.label.localeCompare(b.label, 'de'));
        if (!this.movementRecord) this.origExercise.movementPattern = saved.value;
        this.$refs.movementDialog.close();
      } catch (error) {
        this.movementError = error.response?.data?.message || 'Das Bewegungsmuster konnte nicht gespeichert werden.';
      } finally {
        this.movementSaving = false;
      }
    },
    async createExercise() {
      await this.saveExerciseRecord('create');
    },
    async updateExercise() {
      await this.saveExerciseRecord('update');
    },
    async saveExerciseRecord(action) {
      this.saveError = '';
      if (this.publicationMissing.length) return;
      const {
        id, name, description, seoLink, specialFeatures, previewPicturePath, movementPattern, setupPosition, targetPerSide, beginnerGoal, prescriptions,
        catalogSelectable, easierVariant, exerciseXDeviceOptions, exerciseXExerciseOptions, exerciseXDevices, exerciseXExerciseType
      } = this.origExercise;
      const recorded = await this.$store.dispatch('exercises/' + action, {
        id, name, description, seoLink, specialFeatures, previewPicturePath, movementPattern: movementPattern ?? null,
        setupPosition: setupPosition ?? null, targetPerSide: Boolean(targetPerSide), beginnerGoal: beginnerGoal ?? null,
        prescriptions: prescriptions ?? null, catalogSelectable: Boolean(catalogSelectable), easierVariant: easierVariant || null, exerciseXDeviceOptions, exerciseXExerciseOptions, exerciseXDevices, exerciseXExerciseType
      });
      if (!recorded) this.saveError = 'Die Übung konnte nicht gespeichert werden. Prüfe deine Eingaben und versuche es erneut.';
    },
    async deleteExercise() {
      await this.$store.dispatch("exercises/delete", this.origExercise.id);
    },
    async deleteExerciseImage(key) {
      let imagePath = this.exerciseImages[key];
      let fileName = btoa(this.extractFileName(imagePath));
      let result = null;

      if (imagePath.match(/^\/uploads\//)) {
        result = await this.$store.dispatch("exercises/deleteUploadImage", fileName);
      } else {
        result = await this.$store.dispatch("exercises/deleteExerciseImage", {fileName: fileName, id: this.origExercise.id});
      }

      if (result !== null) {
        this.$delete(this.exerciseImages, key);
      }
    },
    setImageAsPreview(key) {
      this.origExercise.previewPicturePath = this.extractFileName(this.exerciseImages[key]);
      this.previewPictureKey = key;
    },
    reset() {
      this.currentStatus = STATUS_INITIAL;
      this.uploadedFiles = [];
      this.uploadError = null;
    },
    save(formData) {
      this.currentStatus = STATUS_SAVING;
      let me = this;

      upload(formData)
        .then(function() {
          me.$store.dispatch("exercises/loadImages", me.origExercise.id);
          me.currentStatus = STATUS_SUCCESS;
        })
        .catch(err => {
          me.uploadError = err.response;
          me.currentStatus = STATUS_FAILED;
        });
    },
    selectFiles(fileList) {
      if (this.isSaving || !fileList.length) return;
      this.fileCount = fileList.length;
      this.filesChange(this.uploadFieldName, fileList);
    },
    filesChange(fieldName, fileList) {
      const formData = new FormData();

      if (!fileList.length) return;

      Array
        .from(Array(fileList.length).keys())
        .forEach(position => formData.append(fieldName+"[]", fileList[position], fileList[position].name));

      this.save(formData);
    },
    extractFileName(fileName) {
      return fileName.split('/').reverse()[0];
    },
    setEquipmentRole(link, role) {
      link.optionalEquipment = role === 'optional';
      link.alternativeEquipment = role === 'alternative';
    },
    saveDeviceSelection(device) {
      if (!device || this.origExercise.exerciseXDevices.some(link => link.device?.id === device.id)) return;
      const link = { device, optionalEquipment: false, alternativeEquipment: false };
      if (this.isValidId(this.exercise.id)) link.exercise = '/api/exercises/' + this.exercise.id;
      this.origExercise.exerciseXDevices.push(link);
    },
    saveExerciseTypeSelection(exerciseType)
    {
      if (null === exerciseType) {
        this.origExercise.exerciseXExerciseType = [];
        return;
      }

      if (this.origExercise.exerciseXExerciseType[0]
        && this.origExercise.exerciseXExerciseType[0].exerciseType.id === exerciseType.id
      ) {
        return;
      }

      if (this.origExercise.exerciseXExerciseType[0]) {
        this.origExercise.exerciseXExerciseType[0]['exerciseType'] = exerciseType;
        return;
      }

      this.origExercise.exerciseXExerciseType = [];
      let exerciseXExerciseType = {
        'exerciseType': exerciseType
      };

      if (this.isValidId(this.origExercise.id)) {
        exerciseXExerciseType['exercise'] = '/api/exercises/'+this.origExercise.id
      }

      this.origExercise.exerciseXExerciseType.push(exerciseXExerciseType);
    },
    isValidId(id) {
      return id && (typeof id === 'number' || !isNaN(id));
    },
    isGenericId(id) {
      return id && ((typeof id === 'string' || id instanceof String) && id.startsWith('exercise_'));
    }
  }
};
</script>

<!-- SASS styling -->
<style lang="scss">
  .previewActive {
    outline: 2px solid yellow;
  }
</style>