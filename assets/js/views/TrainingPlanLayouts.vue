<template>
  <div>
    <div class="row mt-2 tm-record-heading">
      <h1>Planvorlagen</h1>
      <div class="col-3">
        <button
          type="button"
          class="btn btn-primary tm-add-record"
          @click="editTrainingPlanLayout(generateNewTrainingPlanLayout())"
        >
          <b-icon
            icon="plus-lg"
            aria-hidden="true"
          />
          Vorlage hinzufügen
        </button>
      </div>
    </div>

    <record-status
      :loading="isLoading"
      :failed="hasError"
      :empty="!trainingPlanLayouts?.length"
      empty-message="Noch keine Planvorlagen angelegt."
      @retry="$store.dispatch('trainingPlanLayouts/findAll')"
    />

    <div class="row tm-record-layout">
      <div class="col-3 tm-record-list">
        <b-list-group>
          <div
            v-for="currentTrainingPlanLayout in trainingPlanLayouts"
            :key="currentTrainingPlanLayout.id"
            class="tm-editable-record"
          >
            <b-list-group-item
              href="#"
              class="list-group-item"
              :active="trainingPlanLayout && trainingPlanLayout.id === currentTrainingPlanLayout.id"
              unselectable="on"
              onselectstart="return false;"
              @contextmenu.prevent.stop="handleClick($event, currentTrainingPlanLayout)"
              @click="loadTrainingPlanLayout($event, currentTrainingPlanLayout)"
            >
              {{ currentTrainingPlanLayout.name }}
            </b-list-group-item>
            <button
              type="button"
              class="tm-button tm-secondary tm-edit-record"
              :aria-label="currentTrainingPlanLayout.name + ' bearbeiten'"
              @click="editTrainingPlanLayout(currentTrainingPlanLayout)"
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
          v-if="trainingPlanLayout"
          v-show="leftPanelVisibility && !isPanelLoading"

          :id="trainingPlanLayout.id"

          :key="trainingPlanLayout.id"
          :ref="'trainingPlanLayoutPanel'"

          :training-plan-layout="trainingPlanLayout"
        />
      </div>
    </div>
    <!-- Make sure you add the `ref` attribute, as that is what gives you the ability to open the menu. -->

    <vue-simple-context-menu
      :id="'TrainingPlanLayoutsContextMenu'"
      :ref="'vueSimpleContextMenu'"
      :element-id="'contextMenu'"
      :options="options"
      @optionClicked="optionClicked"
    />
  </div>
</template>

<script>
import RecordStatus from "../components/RecordStatus.vue";
import TrainingPlanLayout from "../components/TrainingPlanLayout.vue";
import TrainingPlanLayoutEdit from "../components/TrainingPlanLayoutEdit.vue";
import IdGenerator from "../shared/idGenerator";

export default {
  name: "TrainingPlanLayoutsView",
  components: {
    RecordStatus,
    TrainingPlanLayout,
    TrainingPlanLayoutEdit
  },
  data() {
    return {
      trainingPlanLayout: null,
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
      return this.$store.getters["trainingPlanLayouts/isLoading"];
    },
    isPanelLoading() {
      return this.$store.getters["trainingPlanLayouts/isPanelLoading"];
    },
    hasError() {
      return this.$store.getters["trainingPlanLayouts/hasError"];
    },
    error() {
      return this.$store.getters["trainingPlanLayouts/error"];
    },
    hasTrainingPlanLayout() {
      return this.$store.getters["trainingPlanLayouts/hasTrainingPlanLayout"];
    },
    trainingPlanLayouts() {
      return this.$store.getters["trainingPlanLayouts/trainingPlanLayouts"];
    },
    findOldRegistered() {
      return this.$store.getters["trainingPlanLayouts/findOldRegistered"];
    }
  },
  created() {
    this.$store.dispatch("trainingPlanLayouts/findAll");
  },
  methods: {
    async loadTrainingPlanLayout(event, trainingPlanLayout) {
      this.clicks++;
      if (this.clicks === 1) {
        this.timer = setTimeout( () => {
          this.showTrainingPlanLayout(trainingPlanLayout);
          this.result.push(event.type);
          this.clicks = 0;
          this.result = [];
        }, this.delay);
      } else {
        this.editTrainingPlanLayout(trainingPlanLayout);
        clearTimeout(this.timer);
        this.result.push('dblclick');
        this.clicks = 0;
        this.result = [];
      }
    },
    async showTrainingPlanLayout(trainingPlanLayout) {
      this.trainingPlanLayout = trainingPlanLayout;
      this.currentPanel = 'TrainingPlanLayout';
      this.leftPanelVisibility=true;
    },
    async editTrainingPlanLayout(trainingPlanLayout) {
      this.trainingPlanLayout = trainingPlanLayout;
      this.currentPanel = 'TrainingPlanLayoutEdit';
      this.leftPanelVisibility = true;
    },
    async deleteTrainingPlanLayout(trainingPlanLayout) {
      if (this.isGenericId(trainingPlanLayout.id)) {
        await this.$store.dispatch("trainingPlanLayouts/unregister", trainingPlanLayout.id);
        this.leftPanelVisibility = false;
      } else {
        await this.$store.dispatch("trainingPlanLayouts/delete", trainingPlanLayout.id);
        this.leftPanelVisibility = false;
      }
    },
    async handleClick(event, trainingPlanLayout) {
      this.$refs.vueSimpleContextMenu.showMenu(event, trainingPlanLayout)
    },
    async optionClicked(event) {
      if ('show' === event.option.slug) {
        this.showTrainingPlanLayout(event.item);
      } else if ('edit' === event.option.slug) {
        this.editTrainingPlanLayout(event.item);
      } else if ('delete' === event.option.slug) {
        this.id = event.item.id;
        this.deleteTrainingPlanLayout(event.item);
      }
    },
    generateIdentifier() {
      return IdGenerator.generate('training_plan_layout_')
    },
    generateNewTrainingPlanLayout() {
      let trainingPlanLayout = this.$store.getters["trainingPlanLayouts/findOldRegistered"];
      if (!trainingPlanLayout) {
        trainingPlanLayout = {
          id: this.generateIdentifier(),
          name: ''
        };

        this.$store.dispatch("trainingPlanLayouts/register", trainingPlanLayout);
      }

      return trainingPlanLayout;
    },
    isGenericId(id) {
      return id && ((typeof id === 'string' || id instanceof String) && id.startsWith('training_plan_layout_'));
    }
  }
};
</script>
