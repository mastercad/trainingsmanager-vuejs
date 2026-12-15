<template>
  <section>
    <h1>Kontakte</h1>
    <form
      class="tm-card tm-contact-form"
      @submit.prevent="createContact"
    >
      <label>Vorname<input
        v-model.trim="firstName"
        required
        autocomplete="given-name"
        class="form-control"
      ></label>
      <label>Nachname<input
        v-model.trim="lastName"
        required
        autocomplete="family-name"
        class="form-control"
      ></label>
      <label>E-Mail-Adresse<input
        v-model.trim="emailAddress"
        type="email"
        required
        autocomplete="email"
        class="form-control"
      ></label>
      <button
        :disabled="isLoading"
        type="submit"
        class="tm-button tm-primary"
      >
        Kontakt anlegen
      </button>
    </form>
    <record-status
      :loading="isLoading"
      :failed="hasError"
      :empty="!hasContacts"
      empty-message="Noch keine Kontakte angelegt."
      @retry="$store.dispatch('contacts/findAll')"
    />
    <contact
      v-for="contact in contacts"
      :id="contact.id"
      :key="contact.id"
      :first-name="contact.firstName"
      :last-name="contact.lastName"
      :email-address="contact.emailAddress"
    />
  </section>
</template>

<script>
import RecordStatus from "../components/RecordStatus.vue";
import Contact from "../components/Contact";

export default {
  name: "ContactsView",
  components: {
    Contact, RecordStatus
  },
  data() {
    return {
      id: -9999,
      firstName: "",
      lastName: "",
      emailAddress: ""
    };
  },
  computed: {
    isLoading() {
      return this.$store.getters["contacts/isLoading"];
    },
    hasError() {
      return this.$store.getters["contacts/hasError"];
    },
    hasContacts() {
      return this.$store.getters["contacts/hasContacts"];
    },
    contacts() {
      return this.$store.getters["contacts/contacts"];
    }
  },
  created() {
    this.$store.dispatch("contacts/findAll");
  },
  methods: {
    async createContact() {
      const result = await this.$store.dispatch("contacts/create", this.$data);
      if (result !== null) {
        this.$data.id = -9999;
        this.$data.firstName = "";
        this.$data.lastName = "";
        this.$data.emailAddress = "";
      }
    }
  }
};
</script>
