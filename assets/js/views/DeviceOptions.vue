<template>
  <div>
    <div class="row mt-2 tm-record-heading">
      <h1>Geräteoptionen</h1>
      <div class="col-3">
        <button
          type="button"
          class="btn btn-primary tm-add-record"
          @click="editDeviceOption(generateNewDeviceOption())"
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
      :empty="!deviceOptions?.length"
      empty-message="Noch keine Geräteoptionen angelegt."
      @retry="$store.dispatch('deviceOptions/findAll')"
    />

    <div class="row tm-record-layout">
      <div class="col-3 tm-record-list">
        <b-list-group>
          <div
            v-for="currentDeviceOption in deviceOptions"
            :key="currentDeviceOption.id"
            class="tm-editable-record"
          >
            <b-list-group-item
              href="#"
              class="list-group-item"
              :active="deviceOption && deviceOption.id === currentDeviceOption.id"
              unselectable="on"
              onselectstart="return false;"
              @contextmenu.prevent.stop="handleClick($event, currentDeviceOption)"
              @click="loadDeviceOption($event, currentDeviceOption)"
            >
              {{ currentDeviceOption.name }}
            </b-list-group-item>
            <button
              type="button"
              class="tm-button tm-secondary tm-edit-record"
              :aria-label="currentDeviceOption.name + ' bearbeiten'"
              @click="editDeviceOption(currentDeviceOption)"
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
          v-if="deviceOption"
          v-show="leftPanelVisibility && !isPanelLoading"

          :id="deviceOption.id"

          :key="deviceOption.id"
          :ref="'deviceOptionPanel'"

          :device-option="deviceOption"
        />
      </div>
    </div>
    <!-- Make sure you add the `ref` attribute, as that is what gives you the ability to open the menu. -->

    <vue-simple-context-menu
      :id="'deviceOptionsContextMenu'"
      :ref="'vueSimpleContextMenu'"
      :element-id="'contextMenu'"
      :options="options"
      @optionClicked="optionClicked"
    />
  </div>
</template>

<script>
import RecordStatus from "../components/RecordStatus.vue";
import DeviceOption from "../components/DeviceOption.vue";
import DeviceOptionEdit from "../components/DeviceOptionEdit.vue";
import IdGenerator from "../shared/idGenerator";

export default {
  name: "DeviceOptionsView",
  components: {
    RecordStatus,
    DeviceOption,
    DeviceOptionEdit
  },
  data() {
    return {
      deviceOption: null,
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
      return this.$store.getters["deviceOptions/isLoading"];
    },
    isPanelLoading() {
      return this.$store.getters["deviceOptions/isPanelLoading"];
    },
    hasError() {
      return this.$store.getters["deviceOptions/hasError"];
    },
    error() {
      return this.$store.getters["deviceOptions/error"];
    },
    hasDeviceOption() {
      return this.$store.getters["deviceOptions/hasDeviceOption"];
    },
    deviceOptions() {
      return this.$store.getters["deviceOptions/deviceOptions"];
    },
    findOldRegistered() {
      return this.$store.getters["deviceOptions/findOldRegistered"];
    }
  },
  created() {
    this.$store.dispatch("deviceOptions/findAll");
  },
  methods: {
    async loadDeviceOption(event, deviceOption) {
      this.clicks++;
      if (this.clicks === 1) {
        this.timer = setTimeout( () => {
          this.showDeviceOption(deviceOption);
          this.result.push(event.type);
          this.clicks = 0;
          this.result = [];
        }, this.delay);
      } else {
        this.editDeviceOption(deviceOption);
        clearTimeout(this.timer);
        this.result.push('dblclick');
        this.clicks = 0;
        this.result = [];
      }
    },
    async showDeviceOption(deviceOption) {
      this.deviceOption = deviceOption;
      this.currentPanel = 'DeviceOption';
      this.leftPanelVisibility=true;
    },
    async editDeviceOption(deviceOption) {
      this.deviceOption = deviceOption;
      this.currentPanel = 'DeviceOptionEdit';
      this.leftPanelVisibility = true;
    },
    async deleteDeviceOption(deviceOption) {
      if (this.isGenericId(deviceOption.id)) {
        await this.$store.dispatch("deviceOptions/unregister", deviceOption.id);
        this.leftPanelVisibility = false;
      } else {
        await this.$store.dispatch("deviceOptions/delete", deviceOption.id);
        this.leftPanelVisibility = false;
      }
    },
    async handleClick(event, deviceOption) {
      this.$refs.vueSimpleContextMenu.showMenu(event, deviceOption)
    },
    async optionClicked(event) {
      if ('show' === event.option.slug) {
        this.showDeviceOption(event.item);
      } else if ('edit' === event.option.slug) {
        this.editDeviceOption(event.item);
      } else if ('delete' === event.option.slug) {
        this.id = event.item.id;
        this.deleteDeviceOption(event.item);
      }
    },
    generateIdentifier() {
      return IdGenerator.generate('device_option_')
    },
    generateNewDeviceOption() {
      let deviceOption = this.$store.getters["deviceOptions/findOldRegistered"];
      if (!deviceOption) {
        deviceOption = {
          id: this.generateIdentifier(),
          name: '',
          defaultValue: ''
        };

        this.$store.dispatch("deviceOptions/register", deviceOption);
      }

      return deviceOption;
    },
    isGenericId(id) {
      return id && ((typeof id === 'string' || id instanceof String) && id.startsWith('device_option_'));
    }
  }
};
</script>
