<template>
  <div>
    <div class="row mt-2 tm-record-heading">
      <h1>Übungstypen</h1>
      <div class="col-3">
        <button
          type="button"
          class="btn btn-primary tm-add-record"
          @click="editExerciseType(generateNewExerciseType())"
        >
          <b-icon
            icon="plus-lg"
            aria-hidden="true"
          />
          Übungstyp hinzufügen
        </button>
      </div>
    </div>

    <record-status
      :loading="isLoading"
      :failed="hasError"
      :empty="!exerciseTypes?.length"
      empty-message="Noch keine Übungstypen angelegt."
      @retry="$store.dispatch('exerciseTypes/findAll')"
    />

    <div class="row tm-record-layout">
      <div class="col-3 tm-record-list">
        <b-list-group>
          <div
            v-for="currentExerciseType in exerciseTypes"
            :key="currentExerciseType.id"
            class="tm-editable-record"
          >
            <b-list-group-item
              href="#"
              class="list-group-item"
              :active="exerciseType && exerciseType.id === currentExerciseType.id"
              unselectable="on"
              onselectstart="return false;"
              @contextmenu.prevent.stop="handleClick($event, currentExerciseType)"
              @click="loadExerciseType($event, currentExerciseType)"
            >
              {{ currentExerciseType.name }}
            </b-list-group-item>
            <button
              type="button"
              class="tm-button tm-secondary tm-edit-record"
              :aria-label="currentExerciseType.name + ' bearbeiten'"
              @click="editExerciseType(currentExerciseType)"
            >
              <b-icon
                icon="pencil"
                aria-hidden="true"
              />
              <span>Bearbeiten</span>
            </button>
          </div>
        </b-list-group>
      </div>
      <div class="col-9 tm-record-panel">
        <component
          :is="currentPanel"
          v-if="exerciseType"
          v-show="leftPanelVisibility && !isPanelLoading"

          :id="exerciseType.id"

          :key="exerciseType.id"
          :ref="'exerciseTypePanel'"

          :exercise-type="exerciseType"
        />
      </div>
    </div>
    <!-- Make sure you add the `ref` attribute, as that is what gives you the ability to open the menu. -->

    <vue-simple-context-menu
      :id="'ExerciseTypesContextMenu'"
      :ref="'vueSimpleContextMenu'"
      :element-id="'contextMenu'"
      :options="options"
      @optionClicked="optionClicked"
    />
  </div>
</template>

<script>
import RecordStatus from "../components/RecordStatus.vue";
import ExerciseType from "../components/ExerciseType.vue";
import ExerciseTypeEdit from "../components/ExerciseTypeEdit.vue";
import IdGenerator from "../shared/idGenerator";

export default {
  name: "ExerciseTypesView",
  components: {
    RecordStatus,
    ExerciseType,
    ExerciseTypeEdit
  },
  data() {
    return {
      exerciseType: null,
      result: [],
      delay: 200,
      clicks: 0,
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
      return this.$store.getters["exerciseTypes/isLoading"];
    },
    isPanelLoading() {
      return this.$store.getters["exerciseTypes/isPanelLoading"];
    },
    hasError() {
      return this.$store.getters["exerciseTypes/hasError"];
    },
    error() {
      return this.$store.getters["exerciseTypes/error"];
    },
    hasExerciseType() {
      return this.$store.getters["exerciseTypes/hasExerciseType"];
    },
    exerciseTypes() {
      return this.$store.getters["exerciseTypes/exerciseTypes"];
    },
    findOldRegistered() {
      return this.$store.getters["exerciseTypes/findOldRegistered"];
    }
  },
  created() {
    this.$store.dispatch("exerciseTypes/findAll");
  },
  methods: {
    async loadExerciseType(event, exerciseType) {
      this.clicks++;
      if (this.clicks === 1) {
        this.timer = setTimeout( () => {
          this.showExerciseType(exerciseType);
          this.result.push(event.type);
          this.clicks = 0;
          this.result = [];
        }, this.delay);
      } else {
        this.editExerciseType(exerciseType);
        clearTimeout(this.timer);
        this.result.push('dblclick');
        this.clicks = 0;
        this.result = [];
      }
    },
    async showExerciseType(exerciseType) {
      this.exerciseType = exerciseType;
      this.currentPanel = 'ExerciseType';
      this.leftPanelVisibility=true;
    },
    async editExerciseType(exerciseType) {
      this.exerciseType = exerciseType;
      this.currentPanel = 'ExerciseTypeEdit';
      this.leftPanelVisibility = true;
    },
    async deleteExerciseType(exerciseType) {
      if (this.isGenericId(exerciseType.id)) {
        await this.$store.dispatch("exerciseTypes/unregister", exerciseType.id);
        this.leftPanelVisibility = false;
      } else {
        await this.$store.dispatch("exerciseTypes/delete", exerciseType.id);
        this.leftPanelVisibility = false;
      }
    },
    async handleClick(event, exerciseType) {
      this.$refs.vueSimpleContextMenu.showMenu(event, exerciseType)
    },
    async optionClicked(event) {
      if ('show' === event.option.slug) {
        this.showExerciseType(event.item);
      } else if ('edit' === event.option.slug) {
        this.editExerciseType(event.item);
      } else if ('delete' === event.option.slug) {
        this.id = event.item.id;
        this.deleteExerciseType(event.item);
      }
    },
    generateIdentifier() {
      return IdGenerator.generate('exercise_type_')
    },
    generateNewExerciseType() {
      let exerciseType = this.$store.getters["exerciseTypes/findOldRegistered"];
      if (!exerciseType) {
        exerciseType = {
          id: this.generateIdentifier(),
          name: ''
        };

        this.$store.dispatch("exerciseTypes/register", exerciseType);
      }

      return exerciseType;
    },
    isGenericId(id) {
      return id && ((typeof id === 'string' || id instanceof String) && id.startsWith('exercise_type_'));
    }
  }
};
</script>
