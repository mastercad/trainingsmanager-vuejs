<template>
  <div>
    <div class="row mt-2 tm-record-heading">
      <h1>Muskelgruppen</h1>
      <div class="col-3">
        <button
          type="button"
          class="btn btn-primary tm-add-record"
          @click="editMuscleGroup(generateNewMuscleGroup())"
        >
          <b-icon
            icon="plus-lg"
            aria-hidden="true"
          />
          Gruppe hinzufügen
        </button>
      </div>
    </div>

    <record-status
      :loading="isLoading"
      :failed="hasError"
      :empty="!muscleGroups?.length"
      empty-message="Noch keine Muskelgruppen angelegt."
      @retry="$store.dispatch('muscleGroups/findAll')"
    />

    <div class="row tm-record-layout">
      <div class="col-3 tm-record-list">
        <b-list-group>
          <div
            v-for="currentMuscleGroup in muscleGroups"
            :key="currentMuscleGroup.id"
            class="tm-editable-record"
          >
            <b-list-group-item
              href="#"
              class="list-group-item"
              :active="muscleGroup && muscleGroup.id === currentMuscleGroup.id"
              unselectable="on"
              onselectstart="return false;"
              @contextmenu.prevent.stop="handleClick($event, currentMuscleGroup)"
              @click="loadMuscleGroup($event, currentMuscleGroup)"
            >
              {{ currentMuscleGroup.name }}
            </b-list-group-item>
            <button
              type="button"
              class="tm-button tm-secondary tm-edit-record"
              :aria-label="currentMuscleGroup.name + ' bearbeiten'"
              @click="editMuscleGroup(currentMuscleGroup)"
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
          v-if="muscleGroup"
          v-show="leftPanelVisibility && !isPanelLoading"

          :id="muscleGroup.id"

          :key="muscleGroup.id"
          :ref="'muscleGroupPanel'"

          :muscle-group="muscleGroup"
        />
      </div>
    </div>

    <vue-simple-context-menu
      :id="'muscleGroupsContextMenu'"
      :ref="'vueSimpleContextMenu'"
      :element-id="'contextMenu'"
      :options="options"
      @optionClicked="optionClicked"
    />
  </div>
</template>

<script>
import RecordStatus from "../components/RecordStatus.vue";
import MuscleGroup from "../components/MuscleGroup.vue";
import MuscleGroupEdit from "../components/MuscleGroupEdit.vue";
import IdGenerator from "../shared/idGenerator";

export default {
  name: "MuscleGroupsView",
  components: {
    RecordStatus,
    MuscleGroup,
    MuscleGroupEdit
  },
  data() {
    return {
      muscleGroup: null,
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
      return this.$store.getters["muscleGroups/isLoading"];
    },
    isPanelLoading() {
      return this.$store.getters["muscleGroups/isPanelLoading"];
    },
    hasError() {
      return this.$store.getters["muscleGroups/hasError"];
    },
    error() {
      return this.$store.getters["muscleGroups/error"];
    },
    hasMuscleGroup() {
      return this.$store.getters["muscleGroups/hasMuscleGroup"];
    },
    muscleGroups() {
      return this.$store.getters["muscleGroups/muscleGroups"];
    },
    findOldRegistered() {
      return this.$store.getters["muscleGroups/findOldRegistered"];
    }
  },
  created() {
    this.$store.dispatch("muscleGroups/findAll");
  },
  methods: {
    async loadMuscleGroup(event, muscleGroup) {
      this.clicks++;
      if (this.clicks === 1) {
        this.timer = setTimeout( () => {
          this.showMuscleGroup(muscleGroup);
          this.result.push(event.type);
          this.clicks = 0;
          this.result = [];
        }, this.delay);
      } else {
        this.editMuscleGroup(muscleGroup);
        clearTimeout(this.timer);
        this.result.push('dblclick');
        this.clicks = 0;
        this.result = [];
      }
    },
    async showMuscleGroup(muscleGroup) {
      this.muscleGroup = muscleGroup;
      this.currentPanel = 'MuscleGroup';
      this.leftPanelVisibility=true;
    },
    async editMuscleGroup(muscleGroup) {
      this.muscleGroup = muscleGroup;
      this.currentPanel = 'MuscleGroupEdit';
      this.leftPanelVisibility = true;
    },
    async deleteMuscleGroup(muscleGroup) {
      if (this.isGenericId(muscleGroup.id)) {
        await this.$store.dispatch("muscleGroups/unregister", muscleGroup.id);
        this.leftPanelVisibility = false;
      } else {
        await this.$store.dispatch("muscleGroups/delete", muscleGroup.id);
        this.leftPanelVisibility = false;
      }
    },
    async handleClick(event, muscleGroup) {
      this.$refs.vueSimpleContextMenu.showMenu(event, muscleGroup)
    },
    async optionClicked(event) {
      if ('show' === event.option.slug) {
        this.showMuscleGroup(event.item);
      } else if ('edit' === event.option.slug) {
        this.editMuscleGroup(event.item);
      } else if ('delete' === event.option.slug) {
        this.id = event.item.id;
        this.deleteMuscleGroup(event.item);
      }
    },
    generateIdentifier() {
      return IdGenerator.generate('muscle_group_')
    },
    generateNewMuscleGroup() {
      let muscleGroup = this.$store.getters["muscleGroups/findOldRegistered"];

      if (!muscleGroup) {
        muscleGroup = {
          id: this.generateIdentifier(),
          name: '',
          seoLink: '',
          color: '#FFFFFF'
        };

        this.$store.dispatch("muscleGroups/register", muscleGroup);
      }

      return muscleGroup;
    },
    isGenericId(id) {
      return id && ((typeof id === 'string' || id instanceof String) && id.startsWith('muscle_group_'));
    }
  }
};
</script>
