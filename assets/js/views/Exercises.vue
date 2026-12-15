<template>
  <div class="exercise-library">
    <template v-if="!leftPanelVisibility">
      <header class="exercise-library-header">
        <h1>{{ managing ? 'Übungen verwalten' : 'Übung finden' }}</h1>
        <button
          v-if="managing"
          type="button"
          class="btn tm-add-record"
          @click="editExercise(generateNewExercise())"
        >
          <b-icon
            icon="plus-lg"
            aria-hidden="true"
          />
          Übung hinzufügen
        </button>
      </header>

      <section
        v-if="!managing"
        class="exercise-goals"
        aria-labelledby="exercise-goals-title"
      >
        <div
          class="exercise-goals-photo"
          :style="{ backgroundImage: 'url(' + trainingHero + ')' }"
          aria-hidden="true"
        />
        <div class="exercise-goals-content">
          <h2 id="exercise-goals-title">
            Was möchtest du heute trainieren?
          </h2>
          <div class="exercise-goal-choices">
            <button
              v-for="goal in goals"
              :key="goal.id"
              type="button"
              :data-goal="goal.id"
              :aria-pressed="activeGoal === goal"
              @click="chooseGoal(goal)"
            >
              <span><strong>{{ goal.title }}</strong><small>{{ goal.description }}</small></span>
              <b-icon
                icon="arrow-up-right"
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </section>

      <section
        class="exercise-library-results"
        aria-label="Übungskatalog"
      >
        <div class="exercise-library-filters">
          <label for="exercise-search">
            Übung suchen
            <input
              id="exercise-search"
              v-model="query"
              type="search"
              class="form-control"
              placeholder="z. B. Rudern"
            >
          </label>
          <label for="exercise-device">
            Gerät
            <select
              id="exercise-device"
              v-model="device"
              class="custom-select"
            >
              <option value="">Alle Geräte</option>
              <option
                v-for="name in deviceNames"
                :key="name"
                :value="name"
              >{{ name }}</option>
            </select>
          </label>
          <label for="exercise-type">
            Übungstyp
            <select
              id="exercise-type"
              v-model="exerciseType"
              class="custom-select"
            >
              <option value="">Alle Typen</option>
              <option
                v-for="name in typeNames"
                :key="name"
                :value="name"
              >{{ name }}</option>
            </select>
          </label>
        </div>

        <p
          v-if="isLoading"
          class="exercise-library-status"
          role="status"
        >
          Übungen werden geladen …
        </p>
        <div
          v-else-if="hasError && !exercises.length"
          class="exercise-library-status"
          role="alert"
        >
          <p>Die Übungen konnten nicht geladen werden.</p>
          <button
            type="button"
            class="btn btn-outline-primary"
            @click="$store.dispatch('exercises/findAll')"
          >
            Erneut laden
          </button>
        </div>
        <template v-else-if="showResults || !exercises.length">
          <h2
            v-if="activeGoal"
            class="exercise-results-title"
          >
            {{ activeGoal.title }}
          </h2>
          <p
            class="exercise-library-status"
            role="status"
          >
            {{ visibleExercises.length }} {{ visibleExercises.length === 1 ? 'Übung' : 'Übungen' }}
          </p>
          <ul
            v-if="managing && visibleExercises.length"
            class="exercise-admin-list"
          >
            <li
              v-for="{ exercise: record, devices, types } in visibleExercises"
              :key="record.id"
              @contextmenu.prevent.stop="handleClick($event, record)"
            >
              <div>
                <button
                  type="button"
                  class="exercise-admin-name"
                  @click="loadExercise(record)"
                >
                  {{ record.name }}
                </button>
                <div
                  v-if="types.length || devices.length"
                  class="exercise-gallery-equipment"
                >
                  {{ [...types, ...devices].join(' · ') }}
                </div>
              </div>
              <button
                type="button"
                class="exercise-library-edit"
                :aria-label="record.name + ' bearbeiten'"
                @click="editExercise(record)"
              >
                <b-icon
                  icon="pencil"
                  aria-hidden="true"
                />
                Bearbeiten
              </button>
            </li>
          </ul>
          <ul
            v-else-if="visibleExercises.length"
            class="exercise-gallery exercise-library-list"
          >
            <li
              v-for="entry in visibleExercises.slice(0, resultLimit)"
              :key="entry.exercise.id"
            >
              <button
                type="button"
                class="exercise-gallery-card"
                :aria-label="entry.exercise.name + ' ansehen'"
                @click="showExercise(entry.exercise)"
              >
                <img
                  v-if="entry.exercise.previewPicturePath && failedPreviews[entry.exercise.id] !== entry.exercise.previewPicturePath"
                  :src="exercisePreview(entry.exercise)"
                  alt=""
                  class="exercise-gallery-preview"
                  loading="lazy"
                  @error="failedPreviews = { ...failedPreviews, [entry.exercise.id]: entry.exercise.previewPicturePath }"
                >
                <span class="exercise-gallery-content">
                  <span
                    v-if="entry.types.length"
                    class="exercise-gallery-type"
                  >{{ entry.types.join(' · ') }}</span>
                  <strong class="exercise-library-title">{{ entry.exercise.name }}</strong>
                  <span
                    v-if="entry.devices.length"
                    class="exercise-gallery-equipment"
                  >{{ entry.devices.join(', ') }}</span>
                  <span
                    v-if="entry.exercise.description && !managing"
                    class="exercise-library-excerpt"
                  >{{ entry.exercise.description }}</span>
                  <span class="exercise-library-view">
                    Ausführung ansehen
                    <b-icon
                      icon="arrow-right"
                      aria-hidden="true"
                    />
                  </span>
                </span>
              </button>
            </li>
          </ul>
          <div
            v-else
            class="exercise-library-empty"
          >
            <h2>{{ hasFilters ? 'Keine passenden Übungen' : 'Noch keine Übungen vorhanden' }}</h2>
            <button
              v-if="hasFilters"
              type="button"
              class="btn btn-outline-primary"
              data-reset-filters
              @click="resetFilters"
            >
              Filter zurücksetzen
            </button>
          </div>
          <button
            v-if="!managing && visibleExercises.length > resultLimit"
            type="button"
            class="btn btn-outline-primary exercise-library-more"
            @click="resultLimit += 12"
          >
            Weitere Übungen anzeigen
          </button>
        </template>
      </section>
    </template>

    <section
      v-else
      class="exercise-library-detail"
      aria-label="Ausgewählte Übung"
    >
      <div class="exercise-library-detail-nav">
        <button
          type="button"
          class="btn btn-outline-primary"
          data-catalog-back
          @click="closePanel"
        >
          <b-icon
            icon="arrow-left"
            aria-hidden="true"
          />
          Zurück zu den Übungen
        </button>
        <button
          v-if="managing && currentPanel === 'Exercise'"
          type="button"
          class="exercise-library-edit"
          @click="editExercise(exercise)"
        >
          <b-icon
            icon="pencil"
            aria-hidden="true"
          />
          Bearbeiten
        </button>
      </div>
      <p
        v-if="isPanelLoading"
        role="status"
      >
        Übung wird verarbeitet …
      </p>
      <component
        v-bind="currentPanel === 'Exercise' ? { muscleLoads } : {}"
        :is="currentPanel"
        v-if="exercise"
        v-show="!isPanelLoading"
        :key="exercise.id"
        :possible-device-options="deviceOptions"
        :possible-exercise-options="exerciseOptions"
        :exercise="exercise"
      />
    </section>

    <vue-simple-context-menu
      v-if="managing"
      id="exercisesContextMenu"
      ref="vueSimpleContextMenu"
      element-id="contextMenu"
      :options="options"
      @optionClicked="optionClicked"
    />
  </div>
</template>

<script>
import trainingHero from "../../images/training-hero.webp";
import { exercisePreview } from "../shared/exerciseMedia";
import TrainingWorkspace from "../controllers/trainingWorkspace";
import Exercise from "../components/Exercise";
import ExerciseEdit from "../components/ExerciseEdit";
import IdGenerator from "../shared/idGenerator";

export default {
  name: "ExercisesView",
  components: {
    Exercise,
    ExerciseEdit
  },
  props: { managing: Boolean },
  data() {
    return {
      exercise: null,
      trainingHero,
      failedPreviews: {},
      muscleLoads: null,
      goals: [
        { id: "strength", title: "Kraft aufbauen", description: "Mit Gewichten oder am Gerät", types: ["Krafttraining", "Masseaufbau"] },
        { id: "bodyweight", title: "Mit dem eigenen Körper trainieren", description: "Eigengewicht und Calisthenics", types: ["Eigengewicht", "Calisthenics"] },
        { id: "mobility", title: "Beweglicher werden", description: "Mobilität und Dehnung", types: ["Mobilität", "Dehnung", "Dehnen"] },
        { id: "endurance", title: "Ausdauer verbessern", description: "Übungen für Kondition und Kreislauf", types: ["Ausdauer", "Kraftausdauer"] }
      ],
      activeGoal: null,
      resultLimit: 12,
      query: "",
      device: "",
      exerciseType: "",
      pendingExercise: null,
      timer: null,
      currentPanel: '',
      leftPanelVisibility: false,
      options: [
        {
          name: 'Bearbeiten',
          slug: 'edit'
        },
        {
          name: 'Ansehen',
          slug: 'show'
        },
        {
          type: 'divider'
        },
        {
          name: 'Löschen',
          slug: 'delete'
        }
      ]
    };
  },
  computed: {
    isLoading() {
      return this.$store.getters["exercises/isLoading"];
    },
    isPanelLoading() {
      return this.$store.getters["exercises/isPanelLoading"];
    },
    hasError() {
      return this.$store.getters["exercises/hasError"];
    },
    error() {
      return this.$store.getters["exercises/error"];
    },
    hasExercises() {
      return this.$store.getters["exercises/hasExercises"];
    },
    exercises() {
      return this.$store.getters["exercises/exercises"];
    },
    devicesById() {
      const devices = this.$store.getters["devices/devices"] || [];
      return new Map(devices.map(device => [String(device.id), device]));
    },
    catalogEntries() {
      return (this.exercises || []).map(exercise => ({
        exercise,
        devices: this.associatedNames(exercise.exerciseXDevices, "device"),
        types: this.associatedNames(exercise.exerciseXExerciseType, "exerciseType")
      })).sort((a, b) => a.exercise.name.localeCompare(b.exercise.name, "de"));
    },
    deviceNames() {
      return this.filterNames("devices");
    },
    typeNames() {
      return this.filterNames("types");
    },
    hasFilters() {
      return !!(this.query.trim() || this.exerciseType || this.device || this.activeGoal);
    },
    showResults() {
      return this.managing || this.hasFilters;
    },
    visibleExercises() {
      const query = this.query.trim().toLocaleLowerCase("de");
      return this.catalogEntries.filter(({ exercise, devices, types }) =>
        exercise.name.toLocaleLowerCase("de").includes(query)
        && (!this.activeGoal || types.some(type => this.activeGoal.types.includes(type)))
        && (!this.device || devices.includes(this.device))
        && (!this.exerciseType || types.includes(this.exerciseType))
      );
    },
    exerciseOptions() {
      return this.$store.getters["exerciseOptions/exerciseOptions"];
    },
    deviceOptions() {
      return this.$store.getters["deviceOptions/deviceOptions"];
    },
    muscles() {
      return this.$store.getters["muscles/muscles"];
    },
    findOldRegistered() {
      return this.$store.getters["exercises/findOldRegistered"];
    }
  },
  watch: {
    managing() {
      this.cancelPendingClick();
      this.exercise = null;
      this.leftPanelVisibility = false;
      this.resetFilters();
    },
    query() { this.resultLimit = 12; },
    device() { this.resultLimit = 12; },
    exerciseType() { this.resultLimit = 12; }
  },
  created() {
    this.$store.dispatch("devices/findAll");
    this.$store.dispatch("exercises/findAll");
  },
  beforeUnmount() {
    this.cancelPendingClick();
  },
  methods: {
    exercisePreview,
    associatedNames(links, relation) {
      const names = (links || []).map(link => {
        const value = link?.[relation];
        if (relation === "device" && typeof value === "string") {
          const id = value.match(/^\/api\/devices\/(\d+)(?:\/images)?$/)?.[1];
          return this.devicesById.get(id)?.name;
        }

        return value?.name;
      });
      return [...new Set(names.filter(Boolean))];
    },
    filterNames(key) {
      return [...new Set(this.catalogEntries.flatMap(entry => entry[key]))].sort((a, b) => a.localeCompare(b, "de"));
    },
    chooseGoal(goal) {
      const currentGoal = this.activeGoal;
      this.resetFilters();
      this.activeGoal = currentGoal === goal ? null : goal;
      if (this.activeGoal) {
        this.$nextTick(() => this.$el.querySelector(".exercise-library-results")?.scrollIntoView?.({ block: "nearest" }));
      }
    },
    resetFilters() {
      this.activeGoal = null;
      this.resultLimit = 12;
      this.query = "";
      this.device = "";
      this.exerciseType = "";
    },
    closePanel() {
      this.leftPanelVisibility = false;
      this.$nextTick(() => document.getElementById("exercise-search")?.focus());
    },
    cancelPendingClick() {
      clearTimeout(this.timer);
      this.pendingExercise = null;
    },
    loadExercise(exercise) {
      const isDoubleClick = this.pendingExercise === exercise;
      this.cancelPendingClick();
      if (isDoubleClick) {
        this.editExercise(exercise);
        return;
      }
      this.pendingExercise = exercise;
      this.timer = setTimeout(() => this.showExercise(exercise), 200);
    },
    async showExercise(exercise) {
      this.cancelPendingClick();
      this.exercise = exercise;
      this.currentPanel = 'Exercise';
      this.leftPanelVisibility = true;
      this.$nextTick(() => this.$el.querySelector('[data-catalog-back]')?.focus());
      const pending = { muscles: [], loading: true };
      this.muscleLoads = pending;
      try {
        const { data } = await TrainingWorkspace.exerciseMuscles(exercise.id);
        if (this.exercise?.id === exercise.id && this.muscleLoads?.loading) this.muscleLoads = { muscles: data };
      } catch {
        if (this.exercise?.id === exercise.id && this.muscleLoads?.loading) this.muscleLoads = { failed: true };
      }
    },
    async editExercise(exercise) {
      this.$store.dispatch("deviceOptions/findAll");
      this.$store.dispatch("exerciseOptions/findAll");
      this.$store.dispatch("muscles/findAll");
      this.cancelPendingClick();
      this.exercise = exercise;
      this.currentPanel = 'ExerciseEdit';
      this.leftPanelVisibility = true;
    },
    async deleteExercise(exercise) {
      if (this.isGenericId(exercise.id)) {
        await this.$store.dispatch("exercises/unregister", exercise.id);
        this.leftPanelVisibility = false;
      } else {
        await this.$store.dispatch("exercises/delete", exercise.id);
        this.leftPanelVisibility = false;
      }
    },
    async handleClick(event, exercise) {
      this.$refs.vueSimpleContextMenu.showMenu(event, exercise)
    },
    async optionClicked(event) {
      if ('show' === event.option.slug) {
        this.showExercise(event.item);
      } else if ('edit' === event.option.slug) {
        this.editExercise(event.item);
      } else if ('delete' === event.option.slug) {
        this.id = event.item.id;
        this.deleteExercise(event.item);
      }
    },
    generateIdentifier() {
      return IdGenerator.generate('exercise_')
    },
    generateNewExercise() {
      let exercise = this.$store.getters["exercises/findOldRegistered"];

      if (!exercise) {
        exercise = {
          id: this.generateIdentifier(),
          name: '',
          description: '',
          seoLink: '',
          specialFeatures: '',
          previewPicturePath: '',
          movementPattern: null,
          catalogSelectable: false,
          exerciseXDevices: [],
          exerciseXExerciseType: [],
          exerciseXDeviceOptions: [],
          exerciseXExerciseOptions: []
        };

        this.$store.dispatch("exercises/register", exercise);
      }

      return exercise;
    },
    isGenericId(id) {
      return id && ((typeof id === 'string' || id instanceof String) && id.startsWith('device_'));
    }
  }
};
</script>
