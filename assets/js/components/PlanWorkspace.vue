<template>
  <div class="tm-plan-layout">
    <section class="tm-card tm-plan-list">
      <h2>Meine Pläne</h2>
      <button
        type="button"
        class="tm-button tm-primary"
        @click="begin"
      >
        <b-icon
          aria-hidden="true"
          icon="plus-lg"
        /> Plan anlegen
      </button>
      <p v-if="!programs.length">
        Du hast noch keine Trainingspläne.
      </p>
      <button
        v-for="program in programs"
        :key="program.id"
        type="button"
        class="tm-plan-choice"
        :aria-pressed="selectedId === program.id"
        @click="selectPlan(program)"
      >
        <strong>{{ program.name }}</strong>
        <small>{{ typeLabel(program.type) }}<span v-if="activeId === program.id"> · Aktiver Plan</span></small>
      </button>
      <app-link
        v-if="authenticated"
        class="tm-button tm-secondary"
        to="/training-plans/index"
      >
        Trainingspläne verwalten
      </app-link>
    </section>

    <section
      v-if="creating"
      class="tm-card tm-plan-editor"
    >
      <h2
        ref="creationHeading"
        tabindex="-1"
      >
        Neuen Trainingsplan anlegen
      </h2>
      <ol
        class="tm-plan-steps"
        aria-label="Schritte zum neuen Plan"
      >
        <li
          v-for="(label, index) in creationSteps"
          :key="label"
          :aria-current="creationStep === index ? 'step' : null"
        >
          {{ label }}
        </li>
      </ol>
      <form
        ref="creationForm"
        class="tm-create-plan"
        novalidate
        @submit.prevent="advanceCreation"
      >
        <div
          v-if="creationStep === 0"
          class="tm-create-fields"
        >
          <label>Was möchtest du mit diesem Plan erreichen?
            <select v-model="creationGoal">
              <option value="">Ich möchte mich noch nicht festlegen</option>
              <option
                v-for="[key, label] in trainingGoals"
                :key="key"
                :value="key"
              >{{ label }}</option>
            </select>
          </label>
          <label>Planname<input
            id="new-training-plan-name"
            v-model.trim="name"
            :aria-invalid="creationIssue?.field === 'new-training-plan-name' && !name ? 'true' : null"
            maxlength="80"
            placeholder="z. B. Training zu Hause"
            required
          ></label>
          <fieldset>
            <legend>Machst du an deinen Trainingstagen dieselben Übungen?</legend>
            <label
              v-for="choice in types"
              :key="choice.type"
              class="tm-plan-type"
            >
              <input
                v-model="type"
                type="radio"
                name="plan-type"
                :value="choice.type"
              >
              <span><strong>{{ choice.label }}</strong><small>{{ choice.description }}</small></span>
            </label>
          </fieldset>
          <p class="tm-plan-choice-help">
            Wenn du noch unsicher bist, kannst du dieselben Übungen für mehrere Tage planen. Wähle unterschiedliche Trainings, wenn du an bestimmten Tagen bewusst andere Übungen machen möchtest.
          </p>
          <fieldset
            v-if="type === 'split'"
            class="tm-split-setup"
          >
            <legend>Welche Trainings möchtest du planen?</legend>
            <p class="tm-split-setup-help">
              Ein Training ist eine Gruppe von Übungen, die du zusammen machst. Wenn du montags und freitags dieselben Übungen machst, brauchst du dafür nur ein Training. Die Tage legst du danach fest.
            </p>
            <label>Mit welcher Vorlage möchtest du anfangen?
              <select
                :value="splitTemplate"
                @change="applySplitTemplate($event.target.value)"
              >
                <option
                  v-for="template in splitTemplates"
                  :key="template.id"
                  :value="template.id"
                >{{ template.label }}</option>
              </select>
            </label>
            <div
              v-for="(unit, index) in creationUnits"
              :key="unit.id"
              class="tm-split-setup-unit"
            >
              <label>Name für Training {{ index + 1 }}
                <input
                  :id="'training-name-' + unit.id"
                  v-model.trim="unit.name"
                  :aria-invalid="creationIssue?.field === 'training-name-' + unit.id && !unit.name ? 'true' : null"
                  required
                  maxlength="80"
                >
              </label>
              <label>Was willst du in Training {{ index + 1 }} üben?
                <select v-model="unit.trainingArea">
                  <option value="Ganzkörper">Alle Bereiche</option>
                  <option
                    v-for="area in creationAreas(unit.trainingArea)"
                    :key="area"
                    :value="area"
                  >{{ area }}</option>
                </select>
              </label>
              <button
                v-if="creationUnits.length > 2"
                class="tm-button tm-outline"
                type="button"
                :aria-label="'Training ' + (index + 1) + ' entfernen'"
                @click="creationUnits.splice(index, 1)"
              >
                Entfernen
              </button>
            </div>
            <button
              type="button"
              class="tm-button tm-secondary"
              @click="addCreationUnit"
            >
              <b-icon
                icon="plus-lg"
                aria-hidden="true"
              /> Training hinzufügen
            </button>
          </fieldset>
        </div>
        <div
          v-else-if="creationStep === 1"
          class="tm-create-fields"
        >
          <h3>Wie möchtest du die Übungen auswählen?</h3>
          <div class="tm-plan-mode">
            <button
              type="button"
              class="tm-button tm-primary"
              @click="chooseCreationMode(true)"
            >
              Vorschlag verwenden
            </button>
            <p>Wir schlagen Übungen vor, die zu deiner Zeit und Ausrüstung passen.</p>
          </div>
          <div class="tm-plan-mode">
            <button
              type="submit"
              class="tm-button tm-secondary"
            >
              Übungen selbst wählen
            </button>
            <p>Du stellst deine Trainings selbst aus der Übungsbibliothek zusammen.</p>
          </div>
        </div>
        <div
          v-else
          class="tm-create-fields"
        >
          <h3>Was soll der Vorschlag berücksichtigen?</h3>
          <div class="tm-fields">
            <label v-if="type === 'standard' && creationGoal !== 'weight-loss'">Welchen Körperbereich möchtest du trainieren?
              <select v-model="goal">
                <option value="Ganzkörper">Den ganzen Körper</option>
                <option>Oberkörper</option>
                <option>Unterkörper</option>
                <option>Rumpf</option>
                <option
                  v-for="area in catalogueAreas"
                  :key="area"
                  :value="area"
                >{{ area }}</option>
              </select>
            </label>
            <label>Wie lange möchtest du pro Training üben?<select
              id="proposal-training-minutes"
              v-model.number="minutes"
              aria-label="Wie lange möchtest du pro Training üben?"
            ><option :value="10">Etwa 10 Minuten</option><option :value="20">Etwa 20 Minuten</option><option :value="30">Etwa 30 Minuten</option><option :value="45">Etwa 45 Minuten</option><option :value="60">Etwa 60 Minuten</option></select></label>
          </div>
          <details>
            <summary>{{ equipment.length ? 'Ausrüstung ändern' : 'Ausrüstung hinzufügen (optional)' }}</summary>
            <p
              v-if="profileLoading"
              role="status"
            >
              Deine Ausrüstung wird geladen.
            </p>
            <p
              v-else-if="profileError"
              role="alert"
            >
              Deine Ausrüstung konnte nicht geladen werden.
            </p>
            <div class="tm-item-actions">
              <a
                class="tm-button tm-outline"
                href="/profil?bereich=ausruestung"
                target="_blank"
                rel="noopener"
              >Ausrüstung im Profil bearbeiten (neuer Tab)</a>
              <button
                type="button"
                class="tm-button tm-secondary"
                :disabled="profileLoading"
                @click="reloadProfileEquipment"
              >
                Ausrüstung aus dem Profil übernehmen
              </button>
            </div>
            <exercise-filter
              label="Verfügbares Gerät suchen"
              placeholder="Gerät hinzufügen"
              value=""
              :options="availableEquipment"
              @select="selectEquipment"
            />
            <div
              class="tm-active-filters"
              aria-label="Verfügbare Ausrüstung"
            >
              <span v-if="!equipment.length">Ohne zusätzliche Ausrüstung</span>
              <button
                v-for="device in equipment"
                :key="device"
                type="button"
                class="tm-chip"
                :aria-label="device + ' entfernen'"
                @click="removeEquipment(device)"
              >
                {{ device }} <b-icon
                  icon="x"
                  aria-hidden="true"
                />
              </button>
            </div>
          </details>
          <div
            v-if="guided"
            class="tm-guided-preview"
          >
            <h3>Vorschau</h3>
            <section
              v-for="(proposal, unitIndex) in proposals"
              :key="proposal.id"
            >
              <h4>{{ proposal.name }}</h4>
              <p
                v-if="!proposal.items.length"
                role="status"
              >
                Für diese Auswahl gibt es keinen passenden Vorschlag. Ändere Trainingsbereich, Zeit oder Ausrüstung. Mit „Zurück“ kannst du auch das Trainingsziel ändern.
              </p>
              <template v-else>
                <p>Ca. {{ proposal.minutes }} Minuten einschließlich geplanter Pausen und Übungswechsel · {{ proposal.goal }}</p>
                <ul>
                  <li
                    v-for="(exercise, index) in proposal.items"
                    :key="exercise.id"
                  >
                    <strong>{{ exercise.name }}</strong> · {{ exercise.equipment }}
                    <span v-if="exercise.area && exercise.area !== 'Allgemein'">{{ exercise.area }}</span>
                    <p>{{ proposal.doses[index] }}</p>
                    <details v-if="proposalAlternatives(proposal, index).length">
                      <summary>Andere Übung wählen</summary>
                      <label>Alternative für {{ exercise.name }}
                        <select
                          :value="exercise.id"
                          @change="changeProposal(unitIndex, index, $event.target.value)"
                        >
                          <option :value="exercise.id">{{ exercise.name }}</option>
                          <option
                            v-for="alternative in proposalAlternatives(proposal, index)"
                            :key="alternative.id"
                            :value="alternative.id"
                          >{{ alternative.name }}</option>
                        </select>
                      </label>
                    </details>
                  </li>
                </ul>
              </template>
            </section>
          </div>
        </div>
        <div
          class="tm-item-actions tm-plan-footer"
          aria-label="Plan anlegen"
        >
          <button
            v-if="creationStep > 0"
            class="tm-button tm-secondary"
            type="button"
            @click="setCreationStep(creationStep - 1)"
          >
            Zurück
          </button>
          <button
            v-if="creationStep === 0"
            class="tm-button tm-primary"
            type="submit"
          >
            Weiter zur Übungsauswahl
          </button>
          <button
            v-if="creationStep === 2"
            class="tm-button tm-primary"
            type="submit"
          >
            Plan erstellen
          </button>
        </div>
      </form>
      <dialog
        ref="creationDialog"
        class="tm-card tm-plan-dialog"
        aria-labelledby="plan-creation-dialog-title"
        aria-describedby="plan-creation-dialog-detail"
        @close="focusCreationField"
      >
        <h2 id="plan-creation-dialog-title">
          {{ creationIssue?.title }}
        </h2>
        <p id="plan-creation-dialog-detail">
          {{ creationIssue?.detail }}
        </p>
        <button
          type="button"
          class="tm-button tm-primary"
          autofocus
          @click="$refs.creationDialog.close()"
        >
          {{ creationIssue?.action }}
        </button>
      </dialog>
    </section>

    <div
      v-else-if="selected"
      class="tm-plan-editor"
    >
      <header class="tm-card tm-plan-title">
        <div>
          <p class="tm-date">
            {{ typeLabel(selected.type) }}
          </p>
          <h2>{{ selected.name }}</h2>
          <p
            v-if="selectedGoalLabel"
            class="tm-plan-intent"
          >
            Trainingsziel: {{ selectedGoalLabel }}
          </p>
          <button
            v-else-if="panel !== 'goals'"
            type="button"
            class="tm-button tm-outline tm-plan-goal-shortcut"
            @click="openPanel('goals')"
          >
            Trainingsziel wählen
          </button>
        </div>
        <span
          v-if="activeId === selected.id && readyProgram"
          class="tm-chip"
        >Aktiver Plan</span>
        <span
          v-else-if="!readyProgram"
          class="tm-chip"
        >Entwurf</span>
        <nav
          class="tm-plan-sections"
          aria-label="Bereich des Trainingsplans"
        >
          <button
            v-for="tab in planPanels"
            :key="tab.id"
            type="button"
            class="tm-plan-section"
            :aria-pressed="panel === tab.id"
            @click="openPanel(tab.id)"
          >
            {{ tab.id === 'week' && selected.block ? 'Wochenvorlage' : tab.label }}
          </button>
        </nav>
      </header>
      <section
        v-if="panel === 'settings'"
        class="tm-card tm-plan-settings"
        aria-label="Plan bearbeiten"
      >
        <h3>Plan bearbeiten</h3>
        <label>Persönliche Notiz zum Plan (optional)
          <input
            :value="selected.objective ?? ''"
            maxlength="120"
            @change="selected.objective = $event.target.value.trim()"
          >
        </label>
        <label>Planname<input
          :value="selected.name"
          maxlength="80"
          @change="restoreName(selected, $event)"
        ></label>
        <details>
          <summary>Plan löschen</summary>
          <p>Der Plan und seine geplanten Trainingstermine werden gelöscht. Abgeschlossene Trainings bleiben im Verlauf.</p>
          <button
            type="button"
            class="tm-button tm-secondary"
            @click="removePlan"
          >
            Plan löschen
          </button>
        </details>
      </section>

      <div
        v-if="panel === 'week'"
        class="tm-plan-panel"
      >
        <p
          v-if="selected.block"
          class="tm-plan-template-note"
        >
          Diese Woche dient als Vorlage. Termine und Übungen für eine laufende Blockwoche änderst du unter „Trainingsblock“.
        </p>
        <section
          v-if="!selected.block && (activeId !== selected.id || !readyProgram)"
          class="tm-card tm-plan-setup"
          aria-label="Plan einrichten"
        >
          <h2>Plan einrichten</h2>
          <p>Wähle erst deine Übungen. Trage dann Tage ein, an denen du Zeit dafür hast. Bei der Wochenprüfung siehst du die gesamte geplante Zeit, bevor du den Plan aktivierst.</p>
          <ol>
            <li :aria-current="setupAction.key === 'exercises' ? 'step' : null">
              Übungen
            </li>
            <li :aria-current="setupAction.key === 'days' ? 'step' : null">
              Trainingstage
            </li>
            <li :aria-current="setupAction.key === 'review' ? 'step' : null">
              Plan prüfen
            </li>
          </ol>
          <p>{{ setupAction.description }}</p>
          <button
            type="button"
            class="tm-button tm-secondary"
            @click="focusSetupAction"
          >
            {{ setupAction.label }}
          </button>
        </section>

        <section
          v-if="!selected.block && (reviewOpen || (readyProgram && activeId !== selected.id))"
          ref="weeklyReviewSection"
          tabindex="-1"
          class="tm-card tm-week-review"
          aria-label="Woche prüfen"
        >
          <h2>Woche prüfen</h2>
          <p v-if="weekMinutes">
            Geplant sind etwa {{ weekMinutes }} Minuten für die Woche, einschließlich Pausen und Übungswechsel.
          </p>
          <p
            v-if="reviewDays.some(day => day.overlap)"
            role="status"
          >
            An mindestens einem Tag stehen mehrere Trainings an. Öffne eines davon, wenn du die Tage besser verteilen möchtest.
          </p>
          <p
            v-if="selectedGoalLabel && weeklyGoalCoverage.unassigned"
            role="status"
          >
            {{ weeklyGoalCoverage.unassigned }} von {{ weeklyGoalCoverage.total }} geplanten Übungseinsätzen haben keine Katalogvorgabe für {{ selectedGoalLabel }}.
            Prüfe die betreffenden Trainings, bevor du den Plan übernimmst.
          </p>
          <p v-else-if="selectedGoalLabel && weeklyGoalCoverage.total">
            Für alle geplanten Übungseinsätze gibt es Katalogvorgaben für {{ selectedGoalLabel }}. Deine Änderungen an den Vorgaben findest du beim jeweiligen Training.
          </p>
          <div v-if="weeklyMovements.patterns.length || weeklyMovements.unassigned">
            <h3>Welche Bewegungen du diese Woche übst</h3>
            <ul v-if="weeklyMovements.patterns.length">
              <li
                v-for="pattern in weeklyMovements.patterns"
                :key="pattern.label"
              >
                {{ pattern.label }} · {{ pattern.days }} {{ pattern.days === 1 ? 'Trainingstag' : 'Trainingstage' }}
              </li>
            </ul>
            <p v-if="weeklyMovements.unassigned">
              Für {{ weeklyMovements.unassigned }} Übungseinsätze fehlt eine Zuordnung. Sie zählen zum Wochenumfang. Die Liste der Bewegungen ist deshalb unvollständig.
            </p>
          </div>
          <ol>
            <li
              v-for="day in reviewDays"
              :key="day.day"
            >
              <h3>{{ day.label }}</h3>
              <p v-if="!day.units.length">
                Kein Training geplant
              </p>
              <template v-else>
                <p>Ca. {{ day.minutes }} Min.<span v-if="day.overlap"> · Mehrere Trainings am selben Tag</span></p>
                <ul>
                  <li
                    v-for="unit in day.units"
                    :key="unit.id"
                  >
                    <button
                      type="button"
                      class="tm-button tm-secondary"
                      @click="focusUnit(unit.id)"
                    >
                      {{ unit.name }} öffnen
                    </button>
                    <span>{{ unit.items.map(item => item.name).join(' · ') || 'Noch keine Übungen' }}</span>
                  </li>
                </ul>
              </template>
            </li>
          </ol>
          <button
            type="button"
            class="tm-button tm-primary"
            :disabled="!readyProgram"
            @click="$emit('activate', selected.id)"
          >
            Plan aktivieren
          </button>
        </section>

        <div
          v-if="undo"
          class="tm-warning tm-undo"
          role="status"
        >
          {{ undo.label }} entfernt.
          <button
            ref="undoAction"
            type="button"
            class="tm-button tm-secondary"
            @click="undoRemoval"
          >
            Rückgängig
          </button>
        </div>
        <nav
          v-if="selected.type === 'split'"
          class="tm-split-units"
          aria-label="Training zum Bearbeiten auswählen"
        >
          <button
            v-for="unit in selected.units"
            :key="unit.id"
            type="button"
            class="tm-plan-choice"
            :aria-pressed="activeUnit?.id === unit.id"
            @click="selectUnit(unit.id)"
          >
            <strong>{{ unit.name }}</strong>
            <small>{{ unit.items.length ? unit.items.length + ' Übungen' : 'Übungen fehlen' }} · {{ scheduledDays(unit) }}</small>
          </button>
        </nav>
        <section
          v-for="unit in selected.units"
          v-show="activeUnit?.id === unit.id"
          :key="unit.id"
          class="tm-card tm-unit"
        >
          <div class="tm-sectionhead tm-unit-header">
            <div>
              <h2
                :id="'unit-' + unit.id"
                tabindex="-1"
              >
                {{ unit.name }}
              </h2>
              <p>{{ unit.items.length }} {{ unit.items.length === 1 ? 'Übung' : 'Übungen' }} · {{ scheduledDays(unit) }}<span v-if="unit.items.length"> · ca. {{ estimateWorkoutMinutes(unit) }} Min.</span></p>
            </div>
            <app-link
              v-if="training"
              class="tm-button tm-secondary"
              to="/training"
            >
              Laufendes Training fortsetzen
            </app-link>
            <button
              v-else-if="!selected.block"
              type="button"
              class="tm-button tm-secondary"
              :disabled="!ready(unit)"
              @click="$emit('start', selected, unit)"
            >
              <b-icon
                aria-hidden="true"
                icon="play-fill"
              /> Training starten
            </button>
          </div>
          <fieldset class="tm-unit-settings">
            <legend>An welchen Tagen möchtest du dieses Training machen?</legend>
            <div class="tm-day-list">
              <label
                v-for="day in weekdays"
                :key="day.index"
              >
                <input
                  v-model="unit.days"
                  type="checkbox"
                  :value="day.index"
                >
                <span>{{ day.label }}</span>
              </label>
            </div>
          </fieldset>
          <div class="tm-add-exercise">
            <label class="tm-unit-area">Was möchtest du hier trainieren?
              <select
                :value="unitTrainingArea(unit, selected.type)"
                @change="unit.trainingArea = $event.target.value"
              >
                <option value="Ganzkörper">Alle Bereiche</option>
                <option
                  v-for="area in trainingAreas"
                  :key="area"
                  :value="area"
                >{{ area }}</option>
              </select>
            </label>
            <exercise-picker
              :catalogue="exercises"
              :area="unitTrainingArea(unit, selected.type)"
              :goal="selected.prescriptionGoal ?? ''"
              :exercises="available(unit)"
              :library="{ path: '/uebungen', query: { unit: unit.id } }"
              @select="addExercise(unit, $event)"
            />
          </div>
          <h3 class="tm-unit-exercises-heading">
            Übungen für dieses Training
          </h3>
          <p
            v-if="!unit.items.length"
            class="tm-unit-empty"
          >
            Noch keine Übungen. Suche nach einer Übung oder öffne die Übungsbibliothek.
          </p>
          <div class="tm-prescriptions">
            <exercise-prescription
              v-for="(exercise, index) in unit.items"
              :key="exercise.id"
              :exercise="exercise"
              :order-group="'plan-' + selected.id + '-' + unit.id"
              :position="index"
              :training-area="unitTrainingArea(unit, selected.type)"
              :plan-goal="selected.prescriptionGoal ?? ''"
              :profile="profiles[exercise.id]"
              :show-purpose="true"
              :program-id="selected.id"
              :first="index === 0"
              :last="index === unit.items.length - 1"
              @update="Object.assign(exercise, $event)"
              @move="move(unit, index, $event)"
              @reorder="move(unit, $event, index - $event)"
              @remove="removeItem(unit.items, index)"
            />
          </div>
          <p
            v-if="unit.items.length && !ready(unit)"
            class="tm-warning"
            role="status"
          >
            Prüfe die Vorgaben der Übungen, bevor du das Training startest.
          </p>
          <details class="tm-unit-management">
            <summary>Training umbenennen oder entfernen</summary>
            <label>Name des Trainings<input
              :value="unit.name"
              maxlength="80"
              @change="restoreName(unit, $event)"
            ></label>
            <button
              v-if="selected.type === 'split' && selected.units.length > 2"
              type="button"
              class="tm-button tm-secondary"
              @click="removeItem(selected.units, selected.units.indexOf(unit))"
            >
              Training entfernen
            </button>
          </details>
        </section>

        <button
          v-if="selected.type === 'split'"
          class="tm-button tm-secondary"
          type="button"
          @click="addUnit"
        >
          <b-icon
            aria-hidden="true"
            icon="plus-lg"
          /> Training hinzufügen
        </button>
      </div>
      <section
        v-if="panel === 'goals'"
        class="tm-card tm-plan-goal"
        aria-label="Trainingsziel und Fortschritt"
      >
        <h3>Trainingsziel und Fortschritt</h3>
        <label>Trainingsziel für den Plan
          <select
            :value="selected.prescriptionGoal ?? ''"
            @change="selected.prescriptionGoal = $event.target.value || null; prescriptionNotice = ''"
          >
            <option value="">Kein Trainingsziel ausgewählt</option>
            <option
              v-for="[key, label] in trainingGoals"
              :key="key"
              :value="key"
            >{{ label }}</option>
          </select>
        </label>
        <p v-if="selected.prescriptionGoal === 'weight-loss'">
          Der Plan schlägt Ausdauerübungen vor. Die Gewichtsmessung zeigt den Verlauf unabhängig von einzelnen Trainingseinheiten.
        </p>
        <p v-else-if="selected.prescriptionGoal === 'weight-gain'">
          Der Plan schlägt Kraftübungen für den Muskelaufbau vor. Die Gewichtsmessung zeigt, wie sich dein Körpergewicht entwickelt.
        </p>
        <p>Neue Übungen erhalten passende Startwerte für dieses Ziel. Bereits geplante Übungen kannst du gezielt aktualisieren.</p>
        <details v-if="matchingPlanExercises.length">
          <summary>Vorgaben im bestehenden Plan aktualisieren</summary>
          <p>Die Katalogwerte ersetzen Sätze, Wiederholungen, Dauer, Pausen und Bewegungstempo bei {{ matchingPlanExercises.length }} geplanten Übungen. Die eingetragenen Gewichte bleiben erhalten.</p>
          <button
            type="button"
            class="tm-button tm-secondary"
            @click="applyPlanGoal"
          >
            Zielvorgaben übernehmen
          </button>
        </details>
        <p
          v-if="prescriptionNotice"
          role="status"
        >
          {{ prescriptionNotice }}
        </p>
        <h3 class="tm-measurement-heading">
          Fortschritt messen
        </h3>
        <ul
          v-if="selectedGoals.length"
          class="tm-plan-goal-list"
        >
          <li
            v-for="goal in selectedGoals"
            :key="goal.id"
          >
            <strong>{{ goal.name }}</strong>
            <span>{{ goal.records.length }} {{ goal.records.length === 1 ? 'Messung' : 'Messungen' }}</span>
          </li>
        </ul>
        <p v-else>
          Wähle optional eine Messgröße, an der du deine Entwicklung erkennen willst.
        </p>
        <div class="tm-item-actions">
          <button
            v-if="!goalEditorOpen"
            ref="goalButton"
            type="button"
            class="tm-button tm-secondary"
            @click="goalEditorOpen = true"
          >
            {{ selectedGoals.length ? 'Messziel hinzufügen' : 'Messziel einrichten' }}
          </button>
          <app-link
            class="tm-button tm-secondary"
            :to="{ path: '/verlauf', query: { plan: selected.id } }"
          >
            Verlauf und Messungen zu diesem Plan
          </app-link>
        </div>
        <plan-goal-editor
          v-if="goalEditorOpen"
          :key="selected.id"
          :plan="selected"
          :goal-label="selectedGoalLabel"
          :unassigned="performanceGoals.filter(goal => !goal.programId)"
          :profiles="profiles"
          @save="savePlanGoal"
          @attach="savePlanGoal"
          @cancel="closeGoalEditor"
          @exercises="focusExercises"
        />
        <p
          v-if="goalSaved"
          role="status"
        >
          Messziel dem Plan zugeordnet.
        </p>
      </section>
      <section
        v-if="panel === 'review'"
        class="tm-card tm-plan-panel"
        aria-label="Übungen prüfen"
      >
        <h3>Übungen prüfen</h3>
        <template
          v-for="unit in selected.units"
          :key="unit.id"
        >
          <h4 v-if="selected.type === 'split'">
            {{ unit.name }}
          </h4>
          <workout-muscle-balance
            v-if="unit.items.length"
            :items="unit.items"
            :profiles="profiles"
            :unit="unit.id"
            :prescription-goal="selected.prescriptionGoal ?? undefined"
            @choose="addExercise(unit, $event)"
            @replace="replaceExercise(unit, $event)"
            @reduce="reduceExercise(unit, $event)"
          />
          <p v-else>
            Für dieses Training sind noch keine Übungen ausgewählt.
          </p>
        </template>
      </section>
      <div
        v-if="panel === 'block'"
        class="tm-plan-panel"
      >
        <training-block-editor
          :key="selected.id"
          :program="selected"
          :profiles="profiles"
          :exercises="exercises"
          :history="history"
          :session="session"
          :now="now"
          :initial-week="selected.id === initialId ? initialWeek : null"
          :initial-unit="selected.id === initialId ? initialUnit : ''"
          @start="(unit, date) => $emit('start', selected, unit, date)"
        />
        <section
          v-if="selected.block && activeId !== selected.id"
          class="tm-card"
        >
          <h2>Training mit diesem Block planen</h2>
          <p>Aktiviere den Plan, damit die Termine des Blocks in deiner Übersicht erscheinen.</p>
          <button
            type="button"
            class="tm-button tm-primary"
            :disabled="!readyProgram"
            @click="$emit('activate', selected.id)"
          >
            Blockplan aktivieren
          </button>
        </section>
      </div>
    </div>
  </div>
</template>

<script>
import ExercisePicker from './ExercisePicker.vue';
import TrainingBlockEditor from './TrainingBlockEditor.vue';
import ExerciseFilter from './ExerciseFilter.vue';
import { estimateWorkoutMinutes } from '../shared/workoutSets';
import { exerciseFilterOptions } from '../shared/exerciseSearch';
import WorkoutMuscleBalance from './WorkoutMuscleBalance.vue';
import ExercisePrescription from './ExercisePrescription.vue';
import PlanGoalEditor from './PlanGoalEditor.vue';
import { beginnerMeasure } from '../shared/exercisePresentation';
import { availableTrainingAreas, fitsTrainingUnit, isProgramReady, newProgram, newUnit, planItem, planGoalOptions, prescriptionValues, splitTemplates, splitUnits, suggestedExercises, suggestionPool, unitTrainingArea, validPrescription, weeklyReview } from '../shared/workoutPlans';

const weekdays = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag']
  .map((label, index) => ({ label, index: (index + 1) % 7 }));

const planPanels = [
  { id: 'goals', label: 'Ziele' },
  { id: 'week', label: 'Trainingswoche' },
  { id: 'block', label: 'Trainingsblock' },
  { id: 'review', label: 'Übungen prüfen' },
  { id: 'settings', label: 'Plan bearbeiten' }
];

const types = [
  { type: 'standard', label: 'Ja, jedes Mal dieselben Übungen', description: 'Du stellst dein Training einmal zusammen und wählst die Tage dafür aus.' },
  { type: 'split', label: 'Nein, andere Übungen je nach Tag', description: 'Zum Beispiel montags Kraftübungen und donnerstags Ausdauer.' }
];

export default {
  name: 'PlanWorkspace',
  components: { PlanGoalEditor, TrainingBlockEditor, ExercisePicker, ExerciseFilter, ExercisePrescription, WorkoutMuscleBalance },
  props: {
    programs: { type: Array, required: true },
    history: { type: Array, default: () => [] },
    performanceGoals: { type: Array, default: () => [] },
    session: { type: Object, default: null },
    now: { type: Number, required: true },
    profileEquipment: { type: Array, default: () => [] },
    profileLoading: Boolean,
    profileError: Boolean,
    profiles: { type: Object, default: () => ({}) },
    activeId: { type: String, default: null },
    exercises: { type: Array, required: true },
    initialId: { type: String, default: '' },
    initialWeek: { type: Number, default: null },
    initialUnit: { type: String, default: '' },
    initialPanel: { type: String, default: '' },
    openGoalOnEntry: Boolean,
    authenticated: Boolean,
    training: Boolean
  },
  emits: ['reload-profile', 'select-panel', 'goal', 'select-plan', 'select-unit', 'create', 'activate', 'remove', 'start'],
  data() {
    return { planPanels, creationGoal: '', prescriptionNotice: '', panel: 'week', goalEditorOpen: this.openGoalOnEntry, goalSaved: false, editingUnitId: this.initialUnit || null, selectedId: this.programs.find(program => program.id === this.initialId)?.id || this.activeId || this.programs[0]?.id, creating: !this.programs.length, creationStep: 0, creationIssue: null, creationSteps: ['Ziel und Aufbau', 'Übungen wählen', 'Vorschlag prüfen'], name: '', type: 'standard', splitTemplate: 'custom', creationUnits: splitUnits(), splitTemplates, weekdays, types, reviewOpen: false, guided: false, goal: 'Ganzkörper', minutes: 20, equipment: [...this.profileEquipment], equipmentChanged: false, proposalChanges: {}, undo: null };
  },
  computed: {
    catalogueAreas() { return availableTrainingAreas(this.exercises, this.creationGoal).filter(area => !['Oberkörper', 'Unterkörper', 'Rumpf'].includes(area)); },
    trainingAreas() {
      const current = unitTrainingArea(this.activeUnit, this.selected?.type);
      return availableTrainingAreas(this.exercises, this.selected?.prescriptionGoal, current);
    },
    selected() { return this.programs.find(program => program.id === this.selectedId); },
    activeUnit() { return this.selected?.units.find(unit => unit.id === this.editingUnitId) ?? this.selected?.units[0]; },
    trainingGoals() { return planGoalOptions(this.exercises); },
    selectedGoalLabel() { return this.trainingGoals.find(([key]) => key === this.selected?.prescriptionGoal)?.[1]; },
    matchingPlanExercises() {
      const plan = this.selected;
      if (!plan?.prescriptionGoal) return [];
      const units = [...plan.units, ...(plan.block?.weeks.flatMap(week => week.units) ?? [])];
      return units.flatMap(unit => unit.items).filter(item => this.profiles[item.id]?.prescriptions?.[plan.prescriptionGoal]);
    },
    selectedGoals() { return this.performanceGoals.filter(goal => goal.programId === this.selected?.id); },
    availableEquipment() {
      return exerciseFilterOptions(this.exercises, 'equipment').filter(device =>
        device !== 'Ohne Geräte' && device !== 'Keine Angabe' && !this.equipment.includes(device));
    },
    proposals() {
      if (!this.guided) return [];
      const units = this.type === 'split' ? this.creationUnits : [{ id: 'standard', name: this.name, trainingArea: this.goal }];
      return units.map((unit, unitIndex) => {
        const goal = this.type === 'standard' && this.creationGoal === 'weight-loss' ? 'Ganzkörper' : unit.trainingArea;
        const settings = { goal, equipment: this.equipment, minutes: this.minutes, prescriptionGoal: this.creationGoal || undefined };
        const items = suggestedExercises(this.exercises, settings).map((exercise, index) =>
          this.exercises.find(candidate => candidate.id === this.proposalChanges[unitIndex + ':' + index]) ?? exercise);
        const prescriptions = items.map(exercise => planItem(exercise, this.creationGoal || undefined));
        return {
          id: unit.id, name: unit.name, goal, items, prescriptions,
          doses: prescriptions.map(item => item.sets + (item.duration != null ? ' × ' : ' Sätze mit je ') + beginnerMeasure(item)),
          minutes: estimateWorkoutMinutes({ items: prescriptions })
        };
      });
    },
    reviewDays() { return weeklyReview(this.selected?.units ?? []); },
    weekMinutes() { return this.reviewDays.reduce((total, day) => total + day.minutes, 0); },
    weeklyGoalCoverage() {
      const entries = this.reviewDays.flatMap(day => day.units.flatMap(unit => unit.items));
      const goal = this.selected?.prescriptionGoal;
      return { total: entries.length, unassigned: entries.filter(item => !this.profiles[item.id]?.prescriptions?.[goal]).length };
    },
    weeklyMovements() {
      const daysByPattern = new Map();
      let unassigned = 0;
      for (const day of this.reviewDays) {
        for (const unit of day.units) {
          for (const item of unit.items) {
            const label = this.profiles[item.id]?.movementLabel;
            if (!label) {
              unassigned += 1;
              continue;
            }
            if (!daysByPattern.has(label)) daysByPattern.set(label, new Set());
            daysByPattern.get(label).add(day.day);
          }
        }
      }
      return { unassigned, patterns: [...daysByPattern].map(([label, days]) => ({ label, days: days.size })) };
    },
    readyProgram() { return isProgramReady(this.selected); },
    setupAction() {
      const units = this.selected?.units ?? [];
      const withoutExercises = units.find(unit => !unit.items.length);
      if (withoutExercises) return {
        key: 'exercises', unit: withoutExercises, description: withoutExercises.name + ': Übungen hinzufügen', label: 'Übungen hinzufügen'
      };
      const invalid = units.find(unit => unit.items.some(exercise => !validPrescription(exercise)));
      if (invalid) return {
        key: 'exercises', unit: invalid, description: invalid.name + ': Vorgaben einer Übung prüfen', label: 'Vorgaben prüfen'
      };
      const unscheduled = units.find(unit => !unit.days.length);
      if (unscheduled) return {
        key: 'days', unit: unscheduled, description: unscheduled.name + ': Trainingstage wählen', label: 'Trainingstage wählen'
      };
      return { key: 'review', description: 'Prüfe deine Trainingswoche und aktiviere den Plan.', label: 'Woche prüfen' };
    }
  },
  watch: {
    profileEquipment(value) { if (!this.equipmentChanged) this.equipment = [...value]; },
    initialPanel() { this.restorePanel(); },
    initialId(id) {
      const plan = this.programs.find(entry => entry.id === id);
      if (plan && this.selectedId !== id) { this.open(plan); this.restorePanel(); }
    },
    initialUnit(id) { this.editingUnitId = id || null; },
    creationUnits: { deep: true, handler: 'resetProposalChanges' },
    creationGoal(value) {
      this.resetProposalChanges();
      if (value === 'weight-loss') {
        this.minutes = Math.max(this.minutes, 30);
      }
    },
    type: 'resetProposalChanges',
    goal: 'resetProposalChanges',
    minutes: 'resetProposalChanges',
    equipment: 'resetProposalChanges'
  },
  mounted() { this.restorePanel(); },
  methods: {
    unitTrainingArea,
    creationAreas(current) {
      const areaSet = new Set(availableTrainingAreas(this.exercises, this.creationGoal, current));
      for (const area of ['Drücken', 'Ziehen']) {
        if (this.exercises.some(exercise => fitsTrainingUnit(exercise, area, this.creationGoal))) areaSet.add(area);
      }
      return [...areaSet].sort((a, b) => a.localeCompare(b, 'de'));
    },
    applySplitTemplate(id) {
      this.splitTemplate = id;
      this.creationUnits = splitUnits(id);
    },
    addCreationUnit() {
      const names = new Set(this.creationUnits.map(unit => unit.name));
      let number = this.creationUnits.length + 1;
      while (names.has('Training ' + number)) number++;
      this.creationUnits.push({ ...newUnit('Training ' + number), trainingArea: 'Ganzkörper' });
      this.$nextTick(() => this.$el.querySelector('.tm-split-setup-unit:last-of-type input')?.focus());
    },
    openPanel(panel) {
      this.panel = panel;
      this.$emit('select-panel', panel);
    },
    restorePanel() {
      this.panel = planPanels.some(tab => tab.id === this.initialPanel)
        ? this.initialPanel : this.selected?.block && (this.initialWeek !== null || !this.initialUnit) ? 'block' : 'week';
    },
    estimateWorkoutMinutes,
    replaceExercise(unit, { from, to }) {
      const index = unit.items.findIndex(item => item.id === from);
      if (index >= 0 && !unit.items.some(item => item.id === to.id)) unit.items.splice(index, 1, planItem(to, this.selected?.prescriptionGoal ?? undefined));
    },
    reduceExercise(unit, id) {
      const item = unit.items.find(exercise => exercise.id === id);
      if (item?.sets > 1) item.sets--;
    },
    resetProposalChanges() { this.proposalChanges = {}; },
    reloadProfileEquipment() {
      this.equipmentChanged = false;
      this.equipment = [...this.profileEquipment];
      this.$emit('reload-profile');
    },
    removeEquipment(device) {
      this.equipmentChanged = true;
      this.equipment = this.equipment.filter(value => value !== device);
    },
    selectEquipment(device) {
      if (!device || this.equipment.includes(device)) return;
      this.equipmentChanged = true;
      this.equipment = [...this.equipment, device];
    },
    proposalAlternatives(proposal, index) {
      const included = new Set(proposal.items.map(exercise => exercise.id));
      return suggestionPool(this.exercises, { goal: proposal.goal, equipment: this.equipment, prescriptionGoal: this.creationGoal || undefined })
        .filter(exercise => !included.has(exercise.id) && validPrescription(planItem(exercise, this.creationGoal || undefined))
          && estimateWorkoutMinutes({ items: proposal.prescriptions.map((item, position) => position === index ? planItem(exercise, this.creationGoal || undefined) : item) }) <= this.minutes);
    },
    changeProposal(unitIndex, index, id) { this.proposalChanges[unitIndex + ':' + index] = id; },
    setCreationStep(step) {
      this.creationStep = step;
      this.$nextTick(() => this.$refs.creationHeading?.focus());
    },
    chooseCreationMode(guided) { this.guided = guided; this.setCreationStep(2); },
    advanceCreation() {
      if (this.creationStep === 0) {
        if (!this.name) {
          this.showCreationIssue({
            title: 'Der Planname fehlt',
            detail: 'Gib deinem Plan einen Namen, zum Beispiel „Training zu Hause“.',
            action: 'Zum Plannamen',
            field: 'new-training-plan-name'
          });
          return;
        }

        const missingName = this.type === 'split' ? this.creationUnits.findIndex(unit => !unit.name) : -1;
        if (missingName !== -1) {
          const number = missingName + 1;
          this.showCreationIssue({
            title: 'Der Name für Training ' + number + ' fehlt',
            detail: 'Gib diesem Training einen Namen, zum Beispiel „Ausdauer am Donnerstag“.',
            action: 'Zum Namen für Training ' + number,
            field: 'training-name-' + this.creationUnits[missingName].id
          });
          return;
        }

        this.creationIssue = null;
        this.setCreationStep(1);
        return;
      }

      if (this.creationStep === 1) this.guided = false;
      const emptyProposal = this.guided && this.proposals.find(proposal => !proposal.items.length);
      if (emptyProposal) {
        this.showCreationIssue({
          title: 'Für „' + emptyProposal.name + '“ fehlen Übungen',
          detail: 'Mit den gewählten Bedingungen gibt es dafür keinen Vorschlag. Ändere Zeit oder Ausrüstung. Über „Zurück“ kannst du den Trainingsbereich ändern oder Übungen selbst auswählen.',
          action: 'Vorschlag anpassen',
          field: 'proposal-training-minutes'
        });
        return;
      }

      this.create();
    },
    showCreationIssue(issue) {
      this.creationIssue = issue;
      this.$nextTick(() => this.$refs.creationDialog?.showModal());
    },
    focusCreationField() {
      this.$refs.creationForm?.querySelector('#' + this.creationIssue.field)?.focus();
    },
    begin() { this.equipment = [...this.profileEquipment]; this.equipmentChanged = false; this.creationGoal = ''; this.goalEditorOpen = false; this.goalSaved = false; this.creating = true; this.creationIssue = null; this.setCreationStep(0); this.name = ''; this.type = 'standard'; this.applySplitTemplate('custom'); this.guided = false; this.undo = null; },
    open(program) { this.prescriptionNotice = ''; this.panel = program.block ? 'block' : 'week'; this.goalEditorOpen = false; this.goalSaved = false; this.editingUnitId = null; this.selectedId = program.id; this.creating = false; this.reviewOpen = false; this.undo = null; },
    selectPlan(program) {
      this.open(program);
      this.$emit('select-plan', program.id);
    },
    selectUnit(id) {
      this.editingUnitId = id;
      this.$emit('select-unit', this.selected.id, id);
    },
    typeLabel(type) { return types.find(choice => choice.type === type)?.label; },
    create() {
      const units = this.type === 'split' ? this.creationUnits.map(unit => ({ ...unit })) : null;
      const program = newProgram(this.name, this.type, [], units);
      if (this.creationGoal) program.prescriptionGoal = this.creationGoal;
      if (this.guided) {
        program.units.forEach((unit, index) => {
          const proposal = this.proposals[index];
          unit.trainingArea = proposal.goal;
          unit.items = proposal.prescriptions;
        });
      }
      this.$emit('create', program);
      this.selectPlan(program);
      this.$nextTick(() => this.focusSetupAction());
    },
    removePlan() {
      const remaining = this.programs.find(program => program.id !== this.selectedId);
      this.$emit('remove', this.selectedId);
      if (remaining) this.selectPlan(remaining);
      else { this.$emit('select-plan', null); this.begin(); }
    },
    addUnit() {
      const unit = newUnit('Weiteres Training');
      this.selected.units.push(unit);
      this.focusUnit(unit.id);
    },
    focusSetupAction() {
      const { unit, key } = this.setupAction;
      if (key === 'review') {
        this.reviewOpen = true;
        this.$nextTick(() => this.$refs.weeklyReviewSection?.focus());
        return;
      }

      this.editingUnitId = unit.id;
      this.$nextTick(() => this.focusUnitSetup(unit, key));
    },
    focusUnitSetup(unit, key) {
      const section = document.getElementById('unit-' + unit.id)?.closest('.tm-unit');
      if (key === 'days') {
        section?.querySelector('.tm-unit-settings')?.querySelector('input[type="checkbox"]')?.focus();
      } else if (unit.items.length) {
        const invalid = unit.items.findIndex(exercise => !validPrescription(exercise));
        const values = section?.querySelectorAll('.tm-prescription')[invalid]?.querySelector('details');
        if (values) values.open = true;
        values?.querySelector('input')?.focus();
      } else {
        section?.querySelector('.tm-add-exercise input')?.focus();
      }
    },
    focusUnit(id) {
      this.panel = 'week';
      this.selectUnit(id);
      this.$nextTick(() => document.getElementById('unit-' + id)?.focus());
    },
    focusExercises() {
      if (!this.activeUnit) return;
      this.openPanel('week');
      this.$nextTick(() => this.focusActivePicker());
    },
    focusActivePicker() {
      const section = document.getElementById('unit-' + this.activeUnit.id)?.closest('.tm-unit');
      section?.querySelector('.tm-add-exercise input')?.focus();
    },
    closeGoalEditor() {
      this.goalEditorOpen = false;
      this.$nextTick(() => this.$refs.goalButton?.focus());
    },
    applyPlanGoal() {
      const items = this.matchingPlanExercises;
      for (const item of items) {
        Object.assign(item, prescriptionValues(this.profiles[item.id], this.selected.prescriptionGoal));
      }
      this.prescriptionNotice = 'Zielvorgaben für ' + items.length + (items.length === 1 ? ' Übung übernommen.' : ' Übungen übernommen.');
    },
    savePlanGoal(goal) {
      this.$emit('goal', goal);
      this.goalSaved = true;
      this.closeGoalEditor();
    },
    removeItem(items, index) {
      const [item] = items.splice(index, 1);
      this.undo = { items, item, index, label: item.name };
      this.$nextTick(() => this.$refs.undoAction?.focus());
    },
    undoRemoval() {
      const { items, item, index } = this.undo;
      if (!items.some(entry => entry.id === item.id)) items.splice(index, 0, item);
      this.undo = null;
    },
    scheduledDays(unit) {
      return weekdays.filter(day => unit.days.includes(day.index)).map(day => day.label.slice(0, 2)).join(', ') || 'Keine festen Tage';
    },
    restoreName(item, event) {
      const input = event.target;
      item.name = input.value.trim() || item.name;
      input.value = item.name;
    },
    available(unit) { return this.exercises.filter(exercise => !unit.items.some(item => item.id === exercise.id)); },
    addExercise(unit, exercise) {
      if (this.available(unit).some(candidate => candidate.id === exercise.id)) unit.items.push(planItem(exercise, this.selected?.prescriptionGoal ?? undefined));
    },
    move(unit, index, offset) {
      if (!unit.items[index] || !unit.items[index + offset]) return;
      const [exercise] = unit.items.splice(index, 1);
      unit.items.splice(index + offset, 0, exercise);
    },
    ready(unit) { return unit.items.length > 0 && unit.items.every(validPrescription); }
  }
};
</script>
