<template>
  <div>
    <div class="row mt-2 tm-record-heading">
      <h1>Übungsoptionen</h1>
      <div class="col-3">
        <button
          type="button"
          class="btn btn-primary tm-add-record"
          @click="editExerciseOption(generateNewExerciseOption())"
        >
          <b-icon
            icon="plus-lg"
            aria-hidden="true"
          />
          Option hinzufügen
        </button>
      </div>
    </div>

    <record-status
      :loading="isLoading"
      :failed="hasError"
      :empty="!exerciseOptions?.length"
      empty-message="Noch keine Übungsoptionen angelegt."
      @retry="$store.dispatch('exerciseOptions/findAll')"
    />

    <div class="row item-wrapper tm-record-layout">
      <div class="col-3 tm-record-list">
        <b-list-group>
          <div
            v-for="currentExerciseOption in exerciseOptions"
            :key="currentExerciseOption.id"
            class="tm-editable-record"
          >
            <b-list-group-item
              href="#"
              class="item-wrapper__item list-group-item list-group-item-action"
              :active="exerciseOption && exerciseOption.id === currentExerciseOption.id"
              unselectable="on"
              onselectstart="return false;"
              @contextmenu.prevent.stop="handleClick($event, currentExerciseOption)"
              @click="loadExerciseOption($event, currentExerciseOption)"
            >
              {{ currentExerciseOption.name }}
            </b-list-group-item>
            <button
              type="button"
              class="tm-button tm-secondary tm-edit-record"
              :aria-label="currentExerciseOption.name + ' bearbeiten'"
              @click="editExerciseOption(currentExerciseOption)"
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
          v-if="exerciseOption"
          v-show="leftPanelVisibility && !isPanelLoading"

          :id="exerciseOption.id"

          :key="exerciseOption.id"
          :ref="'exerciseOptionPanel'"

          :exercise-option="exerciseOption"
        />
      </div>
    </div>
    <!-- Make sure you add the `ref` attribute, as that is what gives you the ability to open the menu. -->

    <vue-simple-context-menu
      :id="'ExerciseOptionsContextMenu'"
      :ref="'vueSimpleContextMenu'"
      :element-id="'contextMenu'"
      :options="options"
      @optionClicked="optionClicked"
    />
  </div>
</template>

<script>
import RecordStatus from "../components/RecordStatus.vue";
import ExerciseOption from "../components/ExerciseOption.vue";
import ExerciseOptionEdit from "../components/ExerciseOptionEdit.vue";
import IdGenerator from "../shared/idGenerator";

export default {
  name: "ExerciseOptionsView",
  components: {
    RecordStatus,
    ExerciseOption,
    ExerciseOptionEdit
  },
  data() {
    return {
      exerciseOption: null,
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
      return this.$store.getters["exerciseOptions/isLoading"];
    },
    isPanelLoading() {
      return this.$store.getters["exerciseOptions/isPanelLoading"];
    },
    hasError() {
      return this.$store.getters["exerciseOptions/hasError"];
    },
    error() {
      return this.$store.getters["exerciseOptions/error"];
    },
    hasExerciseOption() {
      return this.$store.getters["exerciseOptions/hasExerciseOption"];
    },
    exerciseOptions() {
      return this.$store.getters["exerciseOptions/exerciseOptions"];
    },
    findOldRegistered() {
      return this.$store.getters["exerciseOptions/findOldRegistered"];
    }
  },
  created() {
    this.$store.dispatch("exerciseOptions/findAll");
  },
  methods: {
    async loadExerciseOption(event, exerciseOption) {
      this.clicks++;
      if (this.clicks === 1) {
        this.timer = setTimeout( () => {
          this.showExerciseOption(exerciseOption);
          this.result.push(event.type);
          this.clicks = 0;
          this.result = [];
        }, this.delay);
      } else {
        this.editExerciseOption(exerciseOption);
        clearTimeout(this.timer);
        this.result.push('dblclick');
        this.clicks = 0;
        this.result = [];
      }
    },
    async showExerciseOption(exerciseOption) {
      this.exerciseOption = exerciseOption;
      this.currentPanel = 'ExerciseOption';
      this.leftPanelVisibility=true;
    },
    async editExerciseOption(exerciseOption) {
      this.exerciseOption = exerciseOption;
      this.currentPanel = 'ExerciseOptionEdit';
      this.leftPanelVisibility = true;
    },
    async deleteExerciseOption(exerciseOption) {
      if (this.isGenericId(exerciseOption.id)) {
        await this.$store.dispatch("exerciseOptions/unregister", exerciseOption.id);
        this.leftPanelVisibility = false;
      } else {
        await this.$store.dispatch("exerciseOptions/delete", exerciseOption.id);
        this.leftPanelVisibility = false;
      }
    },
    async handleClick(event, exerciseOption) {
      this.$refs.vueSimpleContextMenu.showMenu(event, exerciseOption)
    },
    async optionClicked(event) {
      if ('show' === event.option.slug) {
        this.showExerciseOption(event.item);
      } else if ('edit' === event.option.slug) {
        this.editExerciseOption(event.item);
      } else if ('delete' === event.option.slug) {
        this.id = event.item.id;
        this.deleteExerciseOption(event.item);
      }
    },
    generateIdentifier() {
      return IdGenerator.generate('exercise_option_')
    },
    generateNewExerciseOption() {
      let exerciseOption = this.$store.getters["exerciseOptions/findOldRegistered"];
      if (!exerciseOption) {
        exerciseOption = {
          id: this.generateIdentifier(),
          name: '',
          defaultValue: ''
        };

        this.$store.dispatch("exerciseOptions/register", exerciseOption);
      }

      return exerciseOption;
    },
    isGenericId(id) {
      return id && ((typeof id === 'string' || id instanceof String) && id.startsWith('exercise_option_'));
    }
  }
};
</script>
