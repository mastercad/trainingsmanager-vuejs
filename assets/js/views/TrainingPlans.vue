<template>
  <div>
    <div class="row mt-2 tm-record-heading">
      <h1>Gespeicherte Pläne verwalten</h1>
      <div class="col-3">
        <button
          type="button"
          class="btn btn-primary tm-add-record"
          @click="editTrainingPlan(generateNewTrainingPlan())"
        >
          <b-icon
            icon="plus-lg"
            aria-hidden="true"
          />
          Plan anlegen
        </button>
      </div>
    </div>

    <record-status
      :loading="isLoading"
      :failed="hasError"
      :empty="!trainingPlans?.length"
      empty-message="Noch keine Trainingspläne angelegt."
      @retry="$store.dispatch('trainingPlans/findAll')"
    />

    <div class="row tm-record-layout">
      <div class="col-4 tm-record-list">
        <ul>
          <li
            v-for="currentTrainingPlan in trainingPlans"
            :key="currentTrainingPlan.id"
            class="row tm-editable-record"
            @contextmenu.prevent.stop="handleClick($event, currentTrainingPlan)"
            @click="loadTrainingPlan($event, currentTrainingPlan)"
          >
            <div
              class="list-group-item list-group-item-action"
              :class="{ active: trainingPlan && trainingPlan.id === currentTrainingPlan.id }"
              unselectable="on"
              onselectstart="return false;"
            >
              {{ currentTrainingPlan.name }}
            </div>
            <button
              type="button"
              class="tm-button tm-secondary tm-edit-record"
              :aria-label="currentTrainingPlan.name + ' bearbeiten'"
              @click.stop="editTrainingPlan(currentTrainingPlan)"
            >
              <b-icon
                icon="pencil"
                aria-hidden="true"
              />
              <span>Bearbeiten</span>
            </button>
          </li>
        </ul>
      </div>
      <div class="col-8 tm-record-panel">
        <training-plan-edit
          v-if="panelMode === 'edit' && trainingPlan"
          :key="trainingPlan.id"
          :training-plan="trainingPlan"
          :layouts="trainingPlanLayouts"
        />
        <b-dropdown
          v-if="panelMode !== 'edit'"
          split-variant="outline-primary"
          variant="primary"
          class="m-md-2"
          :text="trainingPlanLayoutText"
        >
          <b-dropdown-item
            v-for="currentTrainingPlanLayout in trainingPlanLayouts"
            :id="currentTrainingPlanLayout.id"
            :key="currentTrainingPlanLayout.name"
            :active="trainingPlanLayoutText === currentTrainingPlanLayout.name"
            @click="switchTrainingPlanLayout(currentTrainingPlanLayout)"
          >
            {{ currentTrainingPlanLayout.name }}
          </b-dropdown-item>
        </b-dropdown>
        <component
          :is="currentPanel"
          v-if="trainingPlan && panelMode === 'show'"
          v-show="leftPanelVisibility && !isPanelLoading"

          :id="trainingPlan.id"

          :key="trainingPlan.id"
          :ref="'trainingPlanPanel'"

          :training-plan="trainingPlan"
        />
      </div>
    </div>
    <!-- Make sure you add the `ref` attribute, as that is what gives you the ability to open the menu. -->

    <vue-simple-context-menu
      :id="'trainingPlansContextMenu'"
      :ref="'vueSimpleContextMenu'"
      :element-id="'contextMenu'"
      :options="options"
      @optionClicked="optionClicked"
    />
  </div>
</template>

<script>
import RecordStatus from "../components/RecordStatus.vue";
import TrainingPlan from "../components/TrainingPlan";
import TrainingPlanSplit from "../components/TrainingPlanSplit";
import TrainingPlanEdit from  "../components/TrainingPlanEdit";
import IdGenerator from "../shared/idGenerator";

export default {
  name: "TrainingPlansView",
  components: {
    RecordStatus,
    TrainingPlan,
    TrainingPlanSplit,
    TrainingPlanEdit
  },
  data() {
    return {
      trainingPlan: null,
      trainingPlanLayout: null,
      trainingPlanLayoutText: 'Planvorlage',
      panelMode: null,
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
      return this.$store.getters["trainingPlans/isLoading"];
    },
    isPanelLoading() {
      return this.$store.getters["trainingPlans/isPanelLoading"];
    },
    hasError() {
      return this.$store.getters["trainingPlans/hasError"];
    },
    error() {
      return this.$store.getters["trainingPlans/error"];
    },
    hasTrainingPlans() {
      return this.$store.getters["trainingPlans/hasTrainingPlans"];
    },
    trainingPlans() {
      return this.$store.getters["trainingPlans/trainingPlans"].filter(
        trainingPlan => trainingPlan.parent == null
      );
    },
    hasTrainingPlanLayouts() {
      return this.$store.getters["trainingPlanLayouts/hasTrainingPlans"];
    },
    trainingPlanLayouts() {
      return this.$store.getters["trainingPlanLayouts/trainingPlanLayouts"];
    },
    possibleExercises() {
      return this.$store.getters["exercises/exercises"];
    },
    possibleDevices() {
      return this.$store.getters["devices/devices"];
    },
    possibleExerciseOptions() {
      return this.$store.getters["exerciseOptions/exerciseOptions"];
    },
    possibleDeviceOptions() {
      return this.$store.getters["deviceOptions/deviceOptions"];
    },
    findOldRegistered() {
      return this.$store.getters["trainingPlans/findOldRegistered"];
    }
  },
  created() {
    this.$store.dispatch("trainingPlans/findAll");
    this.$store.dispatch("trainingPlanLayouts/findAll");
    this.$store.dispatch("exercises/findAll");
    this.$store.dispatch("devices/findAll");
    this.$store.dispatch("exerciseOptions/findAll");
    this.$store.dispatch("deviceOptions/findAll");
  },
  methods: {
    async loadTrainingPlan(event, trainingPlan) {
      this.clicks++;
      if (this.clicks === 1) {
        this.timer = setTimeout( () => {
          this.showTrainingPlan(trainingPlan);
          this.result.push(event.type);
          this.clicks = 0;
          this.result = [];
        }, this.delay);
      } else {
        this.editTrainingPlan(trainingPlan);
        clearTimeout(this.timer);
        this.result.push('dblclick');
        this.clicks = 0;
        this.result = [];
      }
    },
    async showTrainingPlan(trainingPlan) {
      this.panelMode = 'show';
      this.trainingPlan = trainingPlan;
      this.trainingPlanLayoutText = trainingPlan.trainingPlanLayout?.name ?? 'Planvorlage';
      this.currentPanel = this.trainingPlanLayoutText === 'Split' ? 'TrainingPlanSplit' : 'TrainingPlan';
      this.leftPanelVisibility=true;
    },
    async editTrainingPlan(trainingPlan) {
      this.panelMode = 'edit';
      this.trainingPlan = trainingPlan;
      this.trainingPlanLayoutText = trainingPlan.trainingPlanLayout?.name ?? 'Planvorlage';
      this.leftPanelVisibility = true;
    },
    async deleteTrainingPlan(trainingPlan) {
      if (this.isGenericId(trainingPlan.id)) {
        await this.$store.dispatch("trainingPlans/unregister", trainingPlan.id);
        this.leftPanelVisibility = false;
      } else {
        await this.$store.dispatch("trainingPlans/delete", trainingPlan.id);
        this.leftPanelVisibility = false;
      }
    },
    async handleClick(event, trainingPlan) {
      this.$refs.vueSimpleContextMenu.showMenu(event, trainingPlan)
    },
    async optionClicked(event) {
      if ('show' === event.option.slug) {
        this.showTrainingPlan(event.item);
      } else if ('edit' === event.option.slug) {
        this.editTrainingPlan(event.item);
      } else if ('delete' === event.option.slug) {
        this.id = event.item.id;
        this.deleteTrainingPlan(event.item);
      }
    },
    switchTrainingPlanLayout(trainingPlanLayout) {
      this.trainingPlanLayoutText = trainingPlanLayout.name;
      if ('show' === this.panelMode) {
        this.currentPanel = 'Split' === this.trainingPlanLayoutText ? 'TrainingPlanSplit' : 'TrainingPlan';

      }
    },
    generateIdentifier() {
      return IdGenerator.generate('training_plan_')
    },
    generateNewTrainingPlan() {
      return { id: this.generateIdentifier(), name: '', active: false, order: 0 };
    },
    isGenericId(id) {
      return id && ((typeof id === 'string' || id instanceof String) && id.startsWith('training_plan_'));
    }
  }
};
</script>
