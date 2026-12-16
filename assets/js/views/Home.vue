<template>
  <div
    class="tm-workspace"
    :class="'tm-workspace--' + section"
  >
    <header class="tm-pagehead">
      <div>
        <p
          v-if="section === 'overview' || (section === 'workout' && !session)"
          class="tm-date"
        >
          {{ todayLabel }}
        </p>
        <h1>{{ heading }}</h1>
      </div>
      <app-link
        v-if="section === 'library' || section === 'history'"
        class="tm-button tm-secondary"
        to="/training"
      >
        <b-icon
          aria-hidden="true"
          icon="play-fill"
        /> {{ session ? 'Training fortsetzen' : 'Zum Training' }}
      </app-link>
    </header>
    <div
      class="tm-screen-reader"
      role="region"
      aria-label="Trainingshinweis"
      aria-live="polite"
      aria-atomic="true"
    >
      {{ workoutAnnouncement }}
    </div>
    <p
      v-if="workspaceLoading"
      role="status"
    >
      Deine Trainingsdaten werden geladen …
    </p>
    <div
      v-else-if="storageError"
      class="tm-warning"
      role="alert"
    >
      <p>{{ storageError }}</p>
      <button
        v-if="workspaceReady && !storageConflict"
        type="button"
        class="tm-link"
        @click="persist"
      >
        Speichern erneut versuchen
      </button>
      <button
        v-if="!workspaceReady"
        type="button"
        class="tm-link"
        @click="reloadWorkspace"
      >
        Trainingsdaten erneut laden
      </button>
      <button
        v-if="storageConflict && !conflictRemote"
        type="button"
        class="tm-link"
        :disabled="conflictLoading"
        @click="inspectConflict"
      >
        {{ conflictLoading ? 'Stände werden geladen …' : 'Änderungen vergleichen' }}
      </button>
    </div>
    <p
      v-else-if="workspaceReady"
      class="tm-save-status"
      role="status"
      aria-label="Speicherstatus"
    >
      {{ saving ? 'Deine Änderungen werden gespeichert …' : hasUnsavedChanges ? 'Deine Änderungen sind noch offen. Lass diese Seite geöffnet.' : 'Dein Trainingsstand ist im Konto gespeichert.' }}
    </p>
    <section
      v-if="storageConflict && conflictRemote"
      class="tm-card tm-conflict"
      aria-label="Änderungen vergleichen"
    >
      <h2>Änderungen vergleichen</h2>
      <p>Wähle bei Überschneidungen, welchen Stand du übernehmen möchtest. Änderungen in getrennten Bereichen lassen sich zusammenführen.</p>
      <fieldset
        v-for="group in changedGroups"
        :key="group.key"
      >
        <legend>{{ group.label }}</legend>
        <div class="tm-conflict-choices">
          <div
            v-for="side in conflictSides"
            :key="side.key"
          >
            <label v-if="group.conflict">
              <input
                v-model="conflictDecisions[group.key]"
                type="radio"
                :name="'conflict-' + group.key"
                :value="side.key"
              >
              {{ side.label }}
            </label>
            <strong v-else>{{ side.label }}</strong>
            <ul>
              <li
                v-for="line in conflictSummary(group.key, side.key)"
                :key="line"
              >
                {{ line }}
              </li>
            </ul>
          </div>
        </div>
      </fieldset>
      <button
        type="button"
        class="tm-button tm-primary"
        :disabled="!canResolveConflict"
        @click="resolveConflict"
      >
        Auswahl speichern
      </button>
      <p
        v-if="conflictError"
        role="alert"
      >
        {{ conflictError }}
      </p>
    </section>
    <fieldset
      class="tm-workspace tm-workspace-content"
      :disabled="authenticated && !workspaceReady"
    >
      <section
        v-if="section === 'library' && instructionProgram"
        class="tm-card"
        aria-label="Übung für deinen Trainingsplan"
      >
        <p>
          {{ instructionProgram.name }}<template v-if="planPurpose(instructionProgram)">
            · {{ planPurpose(instructionProgram) }}
          </template>
        </p>
        <app-link
          class="tm-link"
          :to="{ path: '/trainingsplaene', query: { plan: instructionProgram.id } }"
        >
          Zurück zu meinem Plan
        </app-link>
      </section>
      <div
        v-if="section === 'guide' && catalogError"
        class="tm-card"
        role="alert"
      >
        <p>Die begleiteten Übungen konnten nicht geladen werden.</p>
        <button
          type="button"
          class="tm-button tm-secondary"
          @click="loadCatalog"
        >
          Erneut versuchen
        </button>
      </div>
      <p
        v-else-if="section === 'guide' && (catalogLoading || guestRestoring)"
        role="status"
      >
        Die begleiteten Übungen werden geladen.
      </p>
      <beginner-guide
        v-else-if="section === 'guide' && !catalogLoading && (!authenticated || workspaceReady)"
        :guidance="guidance || guestGuidance"
        :unit="guidedPreview"
        :authenticated="authenticated"
        :devices="guideDevices"
        :catalogue="exercises"
        :practice="guidanceNext"
        :running="Boolean(session)"
        :scheduled-plan="guidedProgram"
        :has-active-plan="Boolean(activeProgram)"
        :sign-in-target="guideReturnPath"
        :increased="Boolean(guidanceIncrease)"
        @increase="guidanceIncrease = $event"
        @preview="previewGuidance"
        @choice="chooseGuidedExercise"
        @start="startGuidedWorkout"
        @schedule="scheduleGuidance"
        @apply="applyGuidedProposal"
      />

      <template v-if="section === 'overview'">
        <section
          v-if="!authenticated && !session"
          class="tm-hero"
          aria-labelledby="hero-title"
        >
          <img
            :src="trainingHero"
            class="tm-hero-image"
            alt="Trainingsraum mit Kraftgeräten, freier Mattenfläche und Calisthenics-Stange mit Ringen"
            fetchpriority="high"
          >
          <div class="tm-hero-copy">
            <h2 id="hero-title">
              Mach dein Training <em>zu deinem.</em>
            </h2>
            <div class="tm-hero-links">
              <app-link
                class="tm-button tm-hero-action"
                to="/einstieg"
              >
                Erste Einheit finden <b-icon
                  aria-hidden="true"
                  icon="arrow-up-right"
                />
              </app-link>
              <app-link
                class="tm-link"
                to="/training?start=beispiel"
              >
                Erste Einheit ausprobieren
              </app-link>
            </div>
          </div>
        </section>
        <div
          v-else
          class="tm-overview tm-start-overview"
        >
          <section
            class="tm-card tm-next"
            aria-label="Nächster Schritt"
          >
            <div class="tm-sectionhead">
              <b-icon
                aria-hidden="true"
                icon="calendar3"
              />
              <h2>{{ session ? 'Laufendes Training' : activeProgram ? 'Heute geplant' : 'Dein nächstes Training' }}</h2>
            </div>
            <template v-if="session">
              <h3>{{ session.name }}</h3>
              <p>{{ session.logs.length }} von {{ targetSets }} {{ session.items.every(item => item.duration != null) ? 'Durchgängen' : 'Sätzen' }} erfasst</p>
            </template>
            <template v-else-if="activeProgram">
              <h3>{{ todayUnits.length === 1 ? todayUnits[0].name : activeProgram.name }}</h3>
              <p v-if="todayUnits.length === 1">
                {{ activeProgram.name }}
              </p>
              <div
                v-if="!todayUnits.length"
                class="tm-next-date"
              >
                <p>{{ activeProgram.block && !nextScheduledTraining ? 'Im Trainingsblock steht kein weiterer Termin an.' : hasSchedule ? 'Heute steht keine Einheit im Plan.' : 'Lege fest, an welchen Tagen du trainieren möchtest.' }}</p>
                <p v-if="nextScheduledTraining">
                  <strong>Nächster Termin:</strong> {{ dateLabel(nextScheduledTraining.date) }}
                  <span>{{ nextScheduledTraining.units.map(unit => unit.name).join(' · ') }}</span>
                </p>
              </div>
              <ul
                v-else
                class="tm-today-list"
              >
                <li
                  v-for="unit in todayUnits"
                  :key="unit.id"
                >
                  <strong>{{ todayUnits.length > 1 ? unit.name + ' · ' : '' }}{{ exerciseCount(unit) }}</strong>
                  <span
                    v-if="unitStatusToday(unit)"
                    class="tm-chip"
                  >{{ unitStatusToday(unit) }}</span>
                  <ul
                    v-if="unit.items.length"
                    class="tm-today-exercises"
                  >
                    <li
                      v-for="exercise in unit.items"
                      :key="exercise.id"
                    >
                      {{ exercise.name }}
                    </li>
                  </ul>
                  <span v-else>Noch keine Übungen</span>
                </li>
              </ul>
            </template>
            <p v-else-if="plan.items.length">
              {{ plan.name }} · {{ plan.items.length }} {{ plan.items.length === 1 ? 'Übung' : 'Übungen' }}
            </p>
            <p v-else-if="!authenticated">
              Melde dich an, um deinen Trainingsplan und die heutigen Übungen zu sehen.
            </p>
            <h3 v-else-if="workspaceReady">
              {{ guidance ? 'Dein begleitetes Training' : 'Finde deine erste Einheit' }}
            </h3>
            <p v-else-if="workspaceLoading">
              Dein Trainingsplan wird geladen …
            </p>
            <button
              v-if="canStartToday"
              type="button"
              class="tm-button tm-primary"
              @click="startPlannedWorkout(activeProgram, todayUnits[0])"
            >
              <b-icon
                aria-hidden="true"
                icon="play-fill"
              /> Heutige Einheit starten
            </button>
            <app-link
              v-else-if="!session && !activeProgram && !plan.items.length && workspaceReady"
              class="tm-button tm-primary"
              to="/einstieg"
            >
              {{ guidance ? 'Nächste Einheit vorbereiten' : 'Erste Einheit finden' }} <b-icon
                aria-hidden="true"
                icon="arrow-right"
              />
            </app-link>
            <app-link
              v-else-if="!workspaceLoading"
              class="tm-button tm-primary"
              :to="nextStep.to"
            >
              {{ nextStep.label }} <b-icon
                aria-hidden="true"
                icon="arrow-right"
              />
            </app-link>
          </section>
          <section
            v-if="workspaceReady"
            class="tm-week-recap"
            aria-labelledby="training-week-title"
          >
            <div class="tm-sectionhead">
              <span class="tm-icon tm-green"><b-icon
                aria-hidden="true"
                icon="calendar3"
              /></span><h2 id="training-week-title">
                Deine Trainingswoche
              </h2>
            </div>
            <template v-if="weekSchedule.length">
              <p class="tm-week-total">
                <strong>{{ completedScheduledThisWeek }} von {{ weekSchedule.length }}</strong> {{ weekSchedule.length === 1 ? 'geplanter Einheit' : 'geplanten Einheiten' }} abgeschlossen
              </p>
              <progress
                :value="completedScheduledThisWeek"
                :max="weekSchedule.length"
                aria-label="Stand deiner geplanten Trainingswoche"
              />
            </template>
            <p v-else-if="hasSchedule">
              Für diese Woche sind keine Einheiten geplant.
            </p>
            <template v-if="weekNextTraining">
              <p><strong>Nächster Termin</strong><br>{{ dateLabel(weekNextTraining.date) }} · {{ weekNextTraining.units.map(unit => unit.name).join(' · ') }}</p>
              <app-link
                class="tm-link"
                :to="weekNextTraining.today ? '/training' : { path: '/trainingsplaene', query: { plan: activeProgram.id } }"
              >
                {{ weekNextTraining.today ? 'Heutiges Training öffnen' : 'Trainingsplan ansehen' }} <b-icon
                  aria-hidden="true"
                  icon="arrow-right"
                />
              </app-link>
            </template>
            <p v-else-if="hasSchedule">
              {{ activeProgram.block ? 'Im Trainingsblock steht kein weiterer Termin an.' : 'Derzeit steht kein weiterer Termin an.' }}
            </p>
            <template v-else-if="historyEntries.length">
              <p>
                <strong>Letztes Training</strong><br>{{ historyEntries[0].name }} · {{ dateLabel(historyEntries[0].finishedAt) }}<template v-if="historyEntries[0].incomplete">
                  · Teilweise absolviert
                </template>
              </p>
              <button
                v-if="!session && canStart(historyEntries[0])"
                type="button"
                class="tm-link"
                @click="repeatLastWorkout"
              >
                Letzte Einheit wiederholen
              </button>
              <app-link
                v-else-if="!session"
                class="tm-link"
                to="/einstieg"
              >
                Passende Einheit finden
              </app-link>
            </template>
            <template v-else>
              <p>Hier erscheint dein letztes Training, sobald du eine Einheit erfasst hast.</p>
              <app-link
                v-if="!session"
                class="tm-link"
                to="/einstieg"
              >
                Passende Einheit finden
              </app-link>
            </template>
          </section>
        </div>
        <section
          v-if="authenticated && workspaceReady && !activeProgram && !session"
          class="tm-card tm-starter-callout"
        >
          <div><h2>Eigenes Training planen</h2><p>Stelle eine Einheit zusammen oder plane mehrere Wochen mit eigenen Vorgaben.</p></div>
          <div class="tm-item-actions">
            <app-link
              class="tm-button tm-secondary"
              to="/trainingsplaene"
            >
              Eigene Pläne und Trainingsblöcke
            </app-link>
            <app-link
              class="tm-link"
              to="/training#freies-training"
            >
              Freies Training zusammenstellen
            </app-link>
          </div>
        </section>
        <section
          v-if="authenticated && !session && workspaceReady && !activeProgram && !history.length"
          class="tm-card tm-starter-callout"
        >
          <div><h2>Dein erstes Training</h2><p>Eine kurze Einheit mit Übungen ohne Geräte.</p></div>
          <app-link
            class="tm-button tm-secondary"
            to="/training?start=beispiel"
          >
            Erste Einheit ausprobieren <b-icon
              aria-hidden="true"
              icon="arrow-right"
            />
          </app-link>
        </section>
        <div class="tm-sectionhead tm-library-heading">
          <h2>Übungen für den Einstieg</h2><app-link
            class="tm-link"
            to="/uebungen"
          >
            Alle Übungen <b-icon
              aria-hidden="true"
              icon="arrow-right"
            />
          </app-link>
        </div>
      </template>

      <section
        v-if="!authenticated && guestIntroduction"
        class="tm-card tm-guest-entry"
      >
        <h2>{{ guestIntroduction.title }}</h2>
        <p>{{ guestIntroduction.description }}</p>
        <app-link
          class="tm-button tm-primary"
          :to="{ path: '/login', query: { redirect: $route.fullPath } }"
        >
          {{ guestIntroduction.action }}
        </app-link>
        <app-link
          v-if="section !== 'library'"
          class="tm-link"
          to="/training?start=beispiel"
        >
          Beispiel-Einheit ansehen
        </app-link>
      </section>

      <section
        v-if="section === 'library' && authenticated"
        class="tm-card tm-library-search"
        aria-label="Übungen filtern"
      >
        <p
          v-if="selectedGoals.includes('today') && !todayUnits.length"
          class="tm-library-notice"
          role="status"
        >
          Für heute sind keine Übungen im aktiven Plan eingetragen. <app-link to="/trainingsplaene">
            Trainingswoche ansehen
          </app-link>
        </p>
        <div
          class="tm-filter"
          :class="{ 'tm-filters-open': showFilters }"
        >
          <label>Suche<input
            v-model.trim="query"
            type="search"
            placeholder="Übung suchen"
          ></label>
          <button
            type="button"
            class="tm-button tm-secondary tm-filter-toggle"
            :aria-expanded="showFilters"
            aria-controls="exercise-filter-fields"
            @click="showFilters = !showFilters"
          >
            {{ showFilters ? 'Filter ausblenden' : 'Weitere Filter' }}
          </button>
          <div
            id="exercise-filter-fields"
            class="tm-filter-fields"
          >
            <exercise-filter
              label="Trainingsbereich"
              placeholder="Alle Bereiche"
              :value="area"
              :options="areas"
              @select="area = $event"
            />
            <exercise-filter
              label="Ausrüstung"
              placeholder="Alle Geräte"
              :value="equipment"
              :options="equipmentOptions"
              @select="equipment = $event"
            />
            <exercise-filter
              label="Trainingsform"
              placeholder="Alle Trainingsformen"
              :value="style"
              :options="styles"
              @select="style = $event"
            />
          </div>
        </div>
        <div
          class="tm-goal-filters"
          role="group"
          aria-label="Einstiege in die Übungssuche"
        >
          <button
            v-for="choice in libraryGoals"
            :key="choice.value"
            type="button"
            class="tm-button tm-secondary"
            :aria-pressed="String(selectedGoals.includes(choice.value))"
            @click="toggleLibraryGoal(choice.value)"
          >
            {{ choice.label }}
          </button>
        </div>
        <div
          v-if="planTargets.length"
          class="tm-library-plan-scope"
        >
          <label class="tm-library-target">Übungen hinzufügen zu
            <select
              aria-label="Übungen hinzufügen zu"
              :value="exerciseTarget"
              @change="changeExerciseTarget($event.target.value)"
            >
              <option value="">Freies Training</option>
              <option
                v-for="target in planTargets"
                :key="target.id"
                :value="target.id"
              >{{ target.label }}</option>
            </select>
          </label>
          <div
            v-if="libraryPlanTarget && (libraryPlanTarget.area !== 'Ganzkörper' || libraryPlanTarget.prescriptionGoal)"
            class="tm-library-scope-controls"
          >
            <p v-if="libraryPlanTarget.area !== 'Ganzkörper'">
              Trainingsbereich im Plan: <strong>{{ libraryPlanTarget.area }}</strong>
            </p>
            <p v-if="libraryGoalLabel">
              Planziel: <strong>{{ libraryGoalLabel }}</strong>
            </p>
            <label><input
              v-model="libraryAllExercises"
              type="checkbox"
            > Auch andere Übungen zeigen</label>
          </div>
          <p
            v-if="!libraryAllExercises && libraryScope?.usesGeneralPrescriptions"
            role="status"
            class="tm-library-scope-note"
          >
            Für {{ libraryGoalLabel || 'das Planziel' }} fehlen hier passende Vorgaben. Die angezeigten Übungen verwenden allgemeine Startwerte.
          </p>
        </div>
        <div
          v-if="lastLibraryAddition"
          class="tm-library-added"
        >
          <p
            role="status"
            aria-label="Letzte hinzugefügte Übung"
          >
            {{ lastLibraryAddition.name }} wurde {{ lastLibraryAddition.target ? 'zu ' + lastLibraryAddition.target.label : 'zum freien Training' }} hinzugefügt.
          </p>
          <app-link
            class="tm-button tm-secondary"
            :to="lastLibraryAddition.target?.returnTo ?? '/training'"
          >
            {{ lastLibraryAddition.target ? 'Zurück zum Trainingsplan' : 'Zum freien Training' }}
          </app-link>
        </div>
        <div
          v-if="activeFilters.length"
          class="tm-active-filters"
          aria-label="Aktive Filter"
        >
          <button
            v-for="filter in activeFilters"
            :key="filter.key"
            type="button"
            class="tm-chip"
            :aria-label="filter.label + ' entfernen'"
            @click="removeFilter(filter.key)"
          >
            {{ filter.label }} <b-icon
              icon="x"
              aria-hidden="true"
            />
          </button>
          <button
            class="tm-link"
            type="button"
            @click="resetFilters"
          >
            Alle Filter zurücksetzen
          </button>
        </div>
        <p
          v-if="catalogError && visibleExercises.length"
          class="tm-warning"
          role="status"
        >
          Die Übungen konnten nicht geladen werden.
          <button
            class="tm-link"
            type="button"
            @click="loadCatalog"
          >
            Erneut laden
          </button>
        </p>
        <p
          v-else-if="!catalogError && !catalogLoading && !workspaceLoading"
          class="tm-result-count"
          role="status"
        >
          {{ filteredExercises.length }} {{ filteredExercises.length === 1 ? 'Übung' : 'Übungen' }}
        </p>
        <app-link
          class="tm-link tm-library-guide"
          to="/einstieg"
        >
          Eine begleitete Einheit finden
        </app-link>
      </section>

      <section
        v-if="section === 'overview' || section === 'library'"
        class="tm-exercises"
        aria-label="Übungen"
      >
        <article
          v-for="exercise in visibleExercises"
          :key="exercise.id"
          :data-exercise-id="exercise.id"
          class="tm-card tm-exercise"
        >
          <div class="tm-exercise-media">
            <b-icon
              class="tm-exercise-fallback"
              aria-hidden="true"
              :icon="exercise.icon"
            />
            <img
              v-if="exercise.picture"
              :key="exercise.picture"
              class="tm-exercise-demo"
              :src="exercise.picture"
              alt=""
              loading="lazy"
              decoding="async"
              @error="$event.target.hidden = true"
            >
          </div>
          <span class="tm-chip">{{ exercise.area }}</span>
          <h3>{{ exercise.name }}</h3>
          <p>{{ exercise.equipment }}</p>
          <p
            v-if="exercise.description"
            class="tm-exercise-cue"
          >
            {{ exercise.description }}
          </p>
          <details
            class="tm-exercise-instructions"
            :open="$route.query.anleitung === exercise.id"
          >
            <summary>Ausführung</summary>
            <div class="tm-exercise-detail">
              <section>
                <h4>Wofür ist die Übung gedacht?</h4>
                <p>{{ exercise.area && exercise.area !== 'Allgemein' ? exercise.area : exercise.style || 'Der Trainingsbereich ist noch nicht angegeben.' }}</p>
              </section>
              <section>
                <h4>Was brauche ich?</h4>
                <p v-if="setupText(exercise)">
                  {{ setupText(exercise) }}
                </p>
                <p v-if="exercise.equipment === 'Ohne Geräte'">
                  Keine zusätzliche Ausrüstung.
                </p>
                <exercise-equipment
                  :required="exercise.requiredEquipment"
                  :interchangeable="exercise.alternativeEquipment"
                  :optional="exercise.optionalEquipment"
                  :settings="exercise.deviceSettings"
                  :alternatives="equipmentChoices[exercise.id]"
                  :unit="section === 'library' ? exerciseTarget : ''"
                />
              </section>
              <section v-if="exercise.steps?.[0]?.instruction">
                <h4>Wie beginne ich?</h4>
                <p>{{ exercise.steps[0].instruction }}</p>
              </section>
              <section>
                <h4>Wie führe ich sie aus?</h4>
                <p v-if="!exercise.steps?.length">
                  {{ exercise.description || 'Für diese Übung ist keine Beschreibung hinterlegt.' }}
                </p>
                <exercise-steps
                  v-if="exercise.steps?.length"
                  :steps="exercise.steps"
                  :exercise-name="exercise.name"
                />
                <p v-if="exercise.specialFeatures">
                  <strong>Darauf achten: </strong>{{ exercise.specialFeatures }}
                </p>
              </section>
            </div>
            <app-link
              v-if="exercise.easierVariant && authenticated"
              class="tm-link"
              :to="{ path: '/uebungen', query: { suche: exercise.easierVariant, variante: '1', ...(section === 'library' && exerciseTarget ? { unit: exerciseTarget } : {}) } }"
            >
              Leichtere Variante: {{ exercise.easierVariant }}
            </app-link>
          </details>
          <exercise-muscle-loads
            v-if="authenticated"
            :return-to="section === 'library' ? $route.fullPath : ''"
            :muscles="exercise.muscles"
            :mobility="exercise.movement === 'mobility'"
          />
          <template v-if="section === 'library' && authenticated">
            <button
              type="button"
              class="tm-button tm-secondary"
              :disabled="inTarget(exercise.id)"
              @click="addToTarget(exercise)"
            >
              <b-icon
                aria-hidden="true"
                :icon="inTarget(exercise.id) ? 'check2' : 'plus-lg'"
              /> {{ inTarget(exercise.id) ? 'Bereits hinzugefügt' : 'Hinzufügen' }}
            </button>
          </template>
          <button
            v-else-if="authenticated"
            type="button"
            class="tm-button tm-secondary"
            :disabled="inPlan(exercise.id)"
            @click="addExercise(exercise)"
          >
            <b-icon
              aria-hidden="true"
              :icon="inPlan(exercise.id) ? 'check2' : 'plus-lg'"
            /> {{ inPlan(exercise.id) ? 'Im freien Training' : 'Zum freien Training' }}
          </button>
        </article>
        <div
          v-if="!visibleExercises.length"
          class="tm-card tm-empty-exercises"
        >
          <template v-if="catalogError">
            <p role="status">
              {{ section === 'overview' || !authenticated ? 'Die Einstiegsübungen konnten nicht geladen werden.' : 'Die Übungen konnten nicht geladen werden.' }}
            </p>
            <button
              class="tm-button tm-secondary"
              type="button"
              @click="loadCatalog"
            >
              Erneut laden
            </button>
          </template>
          <p
            v-else-if="catalogLoading || workspaceLoading"
            role="status"
          >
            Übungen werden geladen …
          </p>
          <template v-else-if="section === 'library' && authenticated">
            <h2>Keine passenden Übungen</h2>
            <p
              v-if="activeFilters.length"
              role="status"
            >
              Keine Übungen für diese Filter gefunden.
            </p>
            <p
              v-else-if="libraryPlanTarget && !libraryAllExercises"
              role="status"
            >
              Im Trainingsbereich „{{ libraryPlanTarget.area }}“ gibt es derzeit keine Übung mit verwendbaren Vorgaben.
            </p>
            <p
              v-else
              role="status"
            >
              Derzeit sind keine Übungen verfügbar.
            </p>
            <div class="tm-item-actions">
              <button
                v-if="activeFilters.length"
                class="tm-button tm-secondary"
                type="button"
                @click="resetFilters"
              >
                Filter zurücksetzen
              </button>
              <button
                v-if="libraryPlanTarget && !libraryAllExercises && !libraryScope?.exercises.length"
                class="tm-button tm-primary"
                type="button"
                @click="libraryAllExercises = true"
              >
                Ganze Bibliothek ansehen
              </button>
              <app-link
                v-if="libraryPlanTarget"
                class="tm-button tm-outline"
                :to="libraryPlanTarget.returnTo"
              >
                Trainingsbereich im Plan ändern
              </app-link>
            </div>
          </template>
          <p
            v-else-if="section === 'overview'"
            role="status"
          >
            Derzeit sind keine Einstiegsübungen verfügbar.
          </p>
          <p v-else>
            Derzeit sind keine Einstiegsübungen verfügbar.
          </p>
        </div>
      </section>

      <button
        v-if="section === 'library' && authenticated && visibleExercises.length < filteredExercises.length"
        type="button"
        class="tm-button tm-secondary tm-load-exercises"
        @click="exerciseLimit += 24"
      >
        Weitere Übungen anzeigen
      </button>

      <div
        v-if="section === 'plans' && authenticated && !programs.length && workspaceReady"
        class="tm-card"
      >
        <h2>Hilf mir bei der Auswahl</h2>
        <p>Sag, was du erreichen möchtest. Du bekommst einen Vorschlag für Übungen, die du zusammen trainieren kannst.</p>
        <app-link
          class="tm-button tm-secondary"
          to="/einstieg"
        >
          Passende Übungen vorschlagen
        </app-link>
      </div>

      <section
        v-if="section === 'plans' && planFromRoute && planFromRoute === guidance?.programId && workspaceReady && programs.some(plan => plan.id === planFromRoute)"
        class="tm-card tm-plan-confirmation"
        aria-label="Deine Planung im Überblick"
      >
        <h2>Deine Planung im Überblick</h2>
        <p v-if="activeProgram">
          <strong>Aktiver Plan</strong> · {{ activeProgram.name }}
        </p>
        <p v-else>
          Aktiviere einen Plan, damit die Termine in deiner Übersicht erscheinen.
        </p>
        <p v-if="todayUnits.some(unit => !doneToday(unit))">
          <strong>Nächster Termin</strong> · {{ dateLabel(new Date(now)) }} · {{ todayUnits.filter(unit => !doneToday(unit)).map(unit => unit.name).join(' · ') }}
        </p>
        <p v-else-if="nextScheduledTraining">
          <strong>Nächster Termin</strong> · {{ dateLabel(nextScheduledTraining.date) }} · {{ nextScheduledTraining.units.map(unit => unit.name).join(' · ') }}
        </p>
        <p v-else-if="activeProgram?.block">
          Im aktiven Trainingsblock stehen keine weiteren Termine an.
        </p>
        <p v-else-if="activeProgram">
          Für den aktiven Plan ist noch kein Trainingstag eingetragen.
        </p>
      </section>

      <training-calendar
        v-if="section === 'calendar' && workspaceReady"
        :programs="programs"
        :active-id="activeProgramId"
        :history="history"
        :versions="calendarVersions"
        :now="now"
      />

      <plan-workspace
        v-if="section === 'plans' && workspaceReady"
        :key="workspaceGeneration"
        :programs="programs"
        :profile-equipment="profileEquipment"
        :profile-loading="profileLoading"
        :profile-error="profileError"
        :performance-goals="performanceGoals"
        :open-goal-on-entry="$route.query.messziel === '1'"
        :active-id="activeProgramId"
        :exercises="exercises"
        :initial-id="planFromRoute"
        :profiles="muscleProfiles"
        :authenticated="workspaceAdmin"
        :training="Boolean(session)"
        :history="history"
        :session="session"
        :now="now"
        :initial-week="blockWeekFromRoute"
        :initial-panel="typeof $route.query.ansicht === 'string' ? $route.query.ansicht : ''"
        :initial-unit="typeof $route.query.einheit === 'string' ? $route.query.einheit : ''"
        @reload-profile="loadTrainingProfile"
        @select-panel="selectPlanPanel"
        @select-plan="selectPlanInRoute"
        @select-unit="selectPlanInRoute"
        @goal="saveProgramGoal"
        @create="createProgram"
        @activate="activateProgram"
        @remove="removeProgram"
        @start="startPlannedWorkout"
      />

      <p
        v-if="section === 'workout' && guestRestoring"
        role="status"
      >
        Dein Gasttraining wird geladen …
      </p>
      <template v-else-if="section === 'workout'">
        <section
          v-if="!authenticated && demoResult && !session && !guestResultDismissed"
          class="tm-card"
          aria-label="Dein Beispieltraining"
        >
          <h2>{{ demoResult.guidanceGoal ? (demoResult.incomplete ? 'Training beendet' : 'Training abgeschlossen') : (demoResult.incomplete ? 'Beispiel beendet' : 'Beispiel abgeschlossen') }}</h2>
          <p>{{ demoResult.logs.length }} {{ demoResult.items.every(item => item.duration != null) ? (demoResult.logs.length === 1 ? 'Durchgang erfasst' : 'Durchgänge erfasst') : (demoResult.logs.length === 1 ? 'Satz erfasst' : 'Sätze erfasst') }}. Du kannst dein Ergebnis im Konto speichern.</p>
          <app-link
            v-if="demoSaved"
            class="tm-button tm-primary"
            :to="{ path: '/login', query: { redirect: '/verlauf?beispiel=uebernehmen' } }"
          >
            Im Konto speichern
          </app-link>
          <p
            v-else-if="demoSaving"
            role="status"
          >
            Das Beispiel wird für die Anmeldung bereitgestellt …
          </p>
          <div
            v-else
            role="alert"
          >
            <p>Das Beispiel konnte noch nicht für die Anmeldung gespeichert werden.</p>
            <button
              type="button"
              class="tm-link"
              @click="saveDemoResult"
            >
              Erneut versuchen
            </button>
          </div>
          <button
            type="button"
            class="tm-link"
            :disabled="demoSaving"
            @click="returnFromGuestWorkout"
          >
            {{ demoResult.guidanceGoal ? 'Zurück zu meinem Vorschlag' : 'Zurück zur Beispiel-Einheit' }}
          </button>
        </section>
        <div
          v-else-if="!session"
          class="tm-workout-start"
        >
          <p v-if="!authenticated && demoResult">
            <button
              type="button"
              class="tm-link"
              @click="guestResultDismissed = false"
            >
              Letztes Ergebnis öffnen
            </button>
          </p>
          <section
            v-if="!showStarterPreview && !activeProgram && !plan.items.length"
            class="tm-card"
          >
            <h2>Erste Einheit vorbereiten</h2>
            <p>Wir schlagen dir Übungen vor und zeigen dir, was du Schritt für Schritt tun kannst.</p>
            <app-link
              class="tm-button tm-primary"
              to="/einstieg"
            >
              Begleiteten Einstieg öffnen
            </app-link>
          </section>
          <section
            v-if="showStarterPreview"
            class="tm-card"
            aria-label="Beispiel-Einheit"
          >
            <h2>{{ starterEquipment.length ? 'Beispiel-Einheit' : 'Beispiel-Einheit ohne Geräte' }}</h2>
            <template v-if="starterUnit.items.length">
              <p>{{ exerciseCount(starterUnit) }} · ca. {{ starterMinutes }} {{ starterMinutes === 1 ? 'Minute' : 'Minuten' }}</p>
              <p>{{ starterEquipment.length ? 'Benötigt: ' + starterEquipment.join(', ') : 'Ohne zusätzliche Ausrüstung' }}</p>
              <ol class="tm-unit-preview">
                <li
                  v-for="(exercise, index) in starterUnit.items"
                  :key="starterExercises[index].id"
                >
                  <strong>{{ exercise.name }}</strong><span>{{ exercise.sets }} × {{ measureText(exercise) }}</span>
                  <details>
                    <summary>So geht die Übung</summary>
                    <exercise-steps
                      v-if="exercise.steps?.length"
                      :steps="exercise.steps"
                      :exercise-name="exercise.name"
                    />
                    <p v-else-if="exercise.description">
                      {{ exercise.description }}
                    </p>
                    <p v-if="exercise.specialFeatures">
                      {{ exercise.specialFeatures }}
                    </p>
                  </details>
                  <button
                    v-if="starterAlternative(starterExercises[index])"
                    type="button"
                    class="tm-link"
                    @click="toggleStarterExercise(starterExercises[index])"
                  >
                    {{ starterReplacements[starterExercises[index].id] ? 'Zur ursprünglichen Übung wechseln' : starterAlternative(starterExercises[index]).name + ' wählen' }}
                  </button>
                </li>
              </ol>
              <p>Nach jedem Satz kannst du die ausgeführten Wiederholungen erfassen und die nächste Pause starten.</p>
            </template>
            <p
              v-else-if="catalogLoading"
              role="status"
            >
              Die Beispiel-Einheit wird geladen …
            </p>
            <div
              v-else-if="catalogError"
              role="alert"
            >
              <p>Die Beispiel-Einheit konnte nicht geladen werden.</p>
              <button
                type="button"
                class="tm-link"
                @click="loadCatalog"
              >
                Erneut laden
              </button>
            </div>
            <p v-else>
              Derzeit ist keine Beispiel-Einheit verfügbar.
            </p>
            <button
              v-if="!authenticated && starterUnit.items.length"
              type="button"
              class="tm-button tm-primary"
              @click="startDemo"
            >
              Beispiel ohne Konto starten
            </button>
            <app-link
              v-if="!authenticated && starterUnit.items.length"
              class="tm-link"
              :to="{ path: '/login', query: { redirect: '/training?start=beispiel' } }"
            >
              Anmelden und Training starten
            </app-link>
            <button
              v-else-if="authenticated && starterUnit.items.length"
              type="button"
              class="tm-button tm-primary"
              :disabled="!canStart(starterUnit)"
              @click="startWorkout(starterUnit)"
            >
              Beispiel-Einheit starten
            </button>
          </section>
          <p
            v-if="authenticated && (activeProgram || plan.items.length)"
            class="tm-card"
          >
            <app-link
              class="tm-link"
              to="/einstieg"
            >
              Begleitete Einheit vorbereiten
            </app-link>
          </p>
          <section
            v-if="authenticated"
            class="tm-card tm-today"
          >
            <div class="tm-sectionhead tm-unit-header">
              <div>
                <h2>Heute geplant</h2><p v-if="activeProgram">
                  {{ activeProgram.name }}
                </p>
              </div>
              <app-link
                class="tm-link"
                to="/trainingsplaene"
              >
                Trainingspläne <b-icon
                  aria-hidden="true"
                  icon="arrow-right"
                />
              </app-link>
            </div>
            <p v-if="!activeProgram">
              Aktiviere einen Trainingsplan, um deine Einheiten nach Wochentag zu sehen.
            </p>
            <p v-else-if="!todayUnits.length">
              {{ hasSchedule ? 'Heute steht keine Einheit im Plan.' : 'Lege Trainingstage für deinen Plan fest.' }}
            </p>
            <article
              v-for="unit in todayUnits"
              :key="unit.id"
              class="tm-today-unit"
            >
              <div class="tm-unit-header">
                <h3>{{ unit.name }}</h3>
                <span
                  v-if="unitStatusToday(unit)"
                  class="tm-chip"
                >{{ unitStatusToday(unit) }}</span>
              </div>
              <ol
                v-if="unit.items.length"
                class="tm-unit-preview"
              >
                <li
                  v-for="exercise in unit.items"
                  :key="exercise.id"
                >
                  <strong>{{ exercise.name }}</strong>
                  <span>{{ exercise.sets }} × {{ measureText(exercise) }}<template v-if="exercise.weight"> · {{ formatNumber(exercise.weight) }} kg</template></span>
                </li>
              </ol>
              <p v-else>
                Diese Einheit enthält noch keine Übungen.
              </p>
              <button
                type="button"
                class="tm-button tm-primary"
                :disabled="!canStart(unit)"
                @click="startPlannedWorkout(activeProgram, unit)"
              >
                <b-icon
                  aria-hidden="true"
                  icon="play-fill"
                /> {{ doneToday(unit) ? 'Training erneut starten' : 'Training starten' }}
              </button>
            </article>
          </section>
          <section
            v-if="authenticated"
            id="freies-training"
            ref="freeWorkout"
            class="tm-card tm-plan"
            tabindex="-1"
          >
            <div class="tm-sectionhead">
              <h2>Freies Training</h2><app-link
                class="tm-link"
                to="/uebungen"
              >
                Übungen hinzufügen <b-icon
                  aria-hidden="true"
                  icon="plus-lg"
                />
              </app-link>
            </div>
            <div class="tm-free-builder">
              <p>Stell eine einzelne Einheit selbst zusammen. Speichere sie als Standardplan, wenn du sie regelmäßig einplanen möchtest.</p>
              <div
                v-if="previousDraft"
                class="tm-warning tm-undo"
                role="status"
              >
                <span>{{ plan.name }} für dein freies Training übernommen.</span>
                <button
                  type="button"
                  class="tm-link"
                  @click="undoImport"
                >
                  Ersetzung rückgängig machen
                </button>
              </div>
              <details>
                <summary>Name der Einheit ändern</summary>
                <label>Name der Einheit<input
                  v-model.trim.lazy="plan.name"
                  maxlength="80"
                ></label>
              </details>
              <p v-if="!plan.items.length">
                Wähle Übungen aus der Bibliothek oder starte mit einer Beispiel-Einheit.
              </p>
              <button
                v-if="!plan.items.length && starterExercises.length"
                class="tm-button tm-secondary"
                type="button"
                @click="loadStarter"
              >
                Beispiel-Einheit übernehmen
              </button>
              <exercise-prescription
                v-for="(exercise, index) in plan.items"
                :key="exercise.id"
                :exercise="exercise"
                :order-group="'free-training'"
                :position="index"
                :first="index === 0"
                :last="index === plan.items.length - 1"
                @update="Object.assign(exercise, $event)"
                @move="move(index, $event)"
                @reorder="move($event, index - $event)"
                @remove="plan.items.splice(index, 1)"
              />
              <workout-muscle-balance
                :items="plan.items"
                :profiles="muscleProfiles"
                @choose="addExercise"
                @replace="replacePlannedExercise(plan, $event)"
                @reduce="reducePlannedExercise(plan, $event)"
              />
              <p
                v-if="plan.items.length && !canStart(plan)"
                class="tm-warning"
                role="status"
              >
                Prüfe den Namen der Einheit und die Vorgaben der Übungen.
              </p>
              <div
                v-if="plan.items.length"
                class="tm-item-actions"
              >
                <button
                  class="tm-button tm-primary"
                  :disabled="!canStart(plan)"
                  type="button"
                  @click="startWorkout()"
                >
                  <b-icon
                    aria-hidden="true"
                    icon="play-fill"
                  /> Freies Training starten
                </button>
                <button
                  class="tm-button tm-secondary"
                  :disabled="!canStart(plan)"
                  type="button"
                  @click="saveDraftAsPlan"
                >
                  Als Standardplan speichern
                </button>
              </div>
            </div>
            <details
              v-if="authenticated"
              class="tm-existing"
            >
              <summary>Gespeicherten Plan übernehmen</summary>
              <p v-if="!savedPlans.length">
                Es sind keine gespeicherten Einheiten mit Übungen verfügbar.
              </p>
              <div
                v-else
                class="tm-saved-plans"
              >
                <label>Gespeicherte Einheit
                  <select v-model="selectedSavedPlan">
                    <option value="">Bitte auswählen</option>
                    <option
                      v-for="saved in savedPlans"
                      :key="saved.id"
                      :value="saved.id"
                    >
                      {{ saved.label }}
                    </option>
                  </select>
                </label>
                <section
                  v-if="selectedImport"
                  class="tm-import-preview"
                  aria-label="Vorschau der gespeicherten Einheit"
                >
                  <strong>{{ selectedImport.label }}</strong>
                  <p>{{ exerciseCount(selectedImport) }}</p>
                  <ul>
                    <li
                      v-for="exercise in selectedImport.items"
                      :key="exercise.id"
                    >
                      {{ exercise.name }}
                    </li>
                  </ul>
                </section>
                <button
                  type="button"
                  class="tm-button tm-secondary"
                  :disabled="!selectedImport"
                  @click="importPlan"
                >
                  {{ plan.items.length ? 'Aktuellen Entwurf ersetzen' : 'Einheit übernehmen' }}
                </button>
              </div>
              <app-link
                v-if="workspaceAdmin"
                class="tm-link"
                to="/training-plans/index"
              >
                Gespeicherte Pläne verwalten <b-icon
                  aria-hidden="true"
                  icon="arrow-right"
                />
              </app-link>
            </details>
          </section>
        </div>

        <div
          v-else
          class="tm-overview tm-active"
        >
          <section
            v-if="session.restUntil"
            class="tm-card tm-rest-bar"
            aria-label="Pausentimer"
          >
            <strong>{{ timerLabel }}</strong>
            <p>{{ secondsLeft ? 'Pause läuft' : 'Pause beendet' }}</p>
            <button
              v-if="secondsLeft && !currentExercise"
              ref="workoutPrimary"
              type="button"
              class="tm-button tm-secondary"
              @click="endWorkoutPause"
            >
              Pause beenden
            </button>
          </section>
          <section class="tm-workout-main">
            <p
              v-if="!authenticated && guestWorkoutSaveError"
              role="alert"
              class="tm-warning"
            >
              Dieses Training konnte noch nicht zum Fortsetzen gespeichert werden.
              <button
                type="button"
                class="tm-link"
                @click="saveGuestWorkout"
              >
                Erneut versuchen
              </button>
            </p>
            <p
              v-else-if="!authenticated && guestWorkoutStored"
              role="status"
              class="tm-date"
            >
              Auf diesem Gerät zum Fortsetzen gespeichert
            </p>
            <header class="tm-workout-header">
              <p class="tm-date">
                {{ session.name }}
              </p>
              <h2
                :ref="'currentWorkoutHeading'"
                tabindex="-1"
              >
                {{ currentExercise ? currentExercise.name : (session.skipped.length ? 'Alles bearbeitet' : 'Training vollständig erfasst') }}
              </h2>
              <p>{{ session.logs.length }} von {{ targetSets }} {{ session.items.every(item => item.duration != null) ? 'Durchgängen' : 'Sätzen' }} erfasst</p>
              <progress
                :value="session.logs.length"
                :max="targetSets"
                aria-label="Trainingsfortschritt"
              />
              <p
                v-if="lastRecordedSet"
                class="tm-date"
              >
                Zuletzt erfasst · {{ lastRecordedSet.name }} · {{ beginnerMeasure(lastRecordedSet) }}<template v-if="lastRecordedSet.weight">
                  · {{ formatNumber(lastRecordedSet.weight) }} kg
                </template>
              </p>
              <p
                v-if="currentExercise"
                class="tm-set-target"
              >
                {{ currentExercise.duration == null ? 'Satz' : 'Durchgang' }} {{ currentSetNumber }} von {{ currentExercise.sets }} · Ziel {{ beginnerWorkout ? beginnerMeasure(currentExercise) : measureText(currentExercise) }}<template v-if="!beginnerWorkout && exercisePosition(currentExercise).eachSide">
                  pro Seite
                </template><span v-if="currentExercise.weight"> · {{ formatNumber(currentExercise.weight) }} kg</span>
              </p>
            </header>
            <template v-if="currentExercise">
              <div class="tm-workout-layout">
                <div class="tm-workout-guide">
                  <section
                    v-if="showPreparation || currentExerciseSteps[0]?.src || currentExerciseProfile?.picture"
                    class="tm-preparation"
                    :class="{ 'tm-current-preview': !showPreparation }"
                    :aria-label="showPreparation ? 'Vor dem ersten Durchgang' : 'Ausgangsposition'"
                  >
                    <img
                      v-if="currentExerciseSteps[0]?.src || currentExerciseProfile?.picture"
                      :src="currentExerciseSteps[0]?.src || currentExerciseProfile.picture"
                      :alt="currentExercise.name + ' – Ausgangsposition'"
                    >
                    <div v-if="showPreparation">
                      <h3>Vor dem ersten Durchgang</h3>
                      <p v-if="setupText(currentExerciseProfile)">
                        {{ setupText(currentExerciseProfile) }}
                      </p>
                      <p v-if="currentExerciseSteps[0]?.instruction && (!currentTreadmill || currentExerciseSteps[0].instruction !== currentStartCue)">
                        {{ currentExerciseSteps[0].instruction }}
                      </p>
                      <p v-if="!currentTreadmill && currentStartCue && currentStartCue !== currentExerciseSteps[0]?.instruction">
                        {{ currentStartCue }}
                      </p>
                      <p v-if="!currentExerciseSteps.length && currentExerciseProfile.description">
                        {{ currentExerciseProfile.description }}
                      </p>
                      <p v-if="currentExerciseProfile.requiredEquipment?.length">
                        Du brauchst {{ currentExerciseProfile.requiredEquipment.join(', ') }}.
                      </p>
                    </div>
                  </section>
                  <div class="tm-item-actions tm-workout-tools">
                    <button
                      type="button"
                      class="tm-button tm-outline"
                      @click="$refs.workoutInstructions.showModal()"
                    >
                      Ausführung und Hinweise
                    </button>
                    <button
                      type="button"
                      class="tm-button tm-outline"
                      @click="$refs.workoutHelpDialog.showModal()"
                    >
                      Hilfe bei der Übung
                    </button>
                  </div>
                  <dialog
                    ref="workoutHelpDialog"
                    class="tm-card tm-plan-dialog"
                    aria-label="Hilfe bei der Übung"
                  >
                    <h2>Was brauchst du gerade?</h2>
                    <div class="tm-workout-dialog-actions">
                      <button
                        type="button"
                        class="tm-button tm-secondary"
                        @click="$refs.workoutHelpDialog.close(); setWorkoutFeedback('unsure')"
                      >
                        Ich bin unsicher
                      </button>
                      <button
                        type="button"
                        class="tm-button tm-secondary"
                        @click="$refs.workoutHelpDialog.close(); setWorkoutFeedback('hard')"
                      >
                        Zu anstrengend
                      </button>
                      <button
                        type="button"
                        class="tm-button tm-outline"
                        @click="$refs.workoutHelpDialog.close(); $refs.workoutStopDialog.showModal()"
                      >
                        Wegen Beschwerden aufhören
                      </button>
                      <button
                        type="button"
                        class="tm-button tm-outline"
                        @click="$refs.workoutHelpDialog.close()"
                      >
                        Zurück zum Training
                      </button>
                    </div>
                  </dialog>
                  <dialog
                    ref="workoutStopDialog"
                    class="tm-card tm-plan-dialog"
                    aria-labelledby="workout-stop-title"
                    aria-describedby="workout-stop-detail"
                  >
                    <h2 id="workout-stop-title">
                      Training wegen Beschwerden beenden?
                    </h2>
                    <p id="workout-stop-detail">
                      Deine bisher erfassten Übungen bleiben gespeichert. Die noch offenen Übungen bleiben im Protokoll offen.
                    </p>
                    <div class="tm-item-actions">
                      <button
                        type="button"
                        class="tm-button tm-secondary"
                        @click="$refs.workoutStopDialog.close()"
                      >
                        Zurück
                      </button>
                      <button
                        type="button"
                        class="tm-button tm-primary"
                        @click="finishForDiscomfort"
                      >
                        Ergebnis speichern und beenden
                      </button>
                    </div>
                  </dialog>
                  <div
                    v-if="workoutHelp"
                    class="tm-warning"
                    role="status"
                  >
                    <p v-if="session.feedback === 'hard'">
                      Du kannst hier eine Pause machen, den nächsten Satz mit angepassten Werten erfassen oder die Übung auslassen.
                    </p>
                    <button
                      v-if="session.feedback === 'hard' && !secondsLeft && (currentExercise.duration == null || durationMeasured)"
                      type="button"
                      class="tm-button tm-secondary"
                      @click="adjustPerformed"
                    >
                      Erfasste Werte anpassen
                    </button>
                    <p v-if="session.feedback !== 'hard'">
                      Die Ausführung ist geöffnet. Du kannst die Hinweise ansehen oder den aktuellen {{ currentExercise.duration == null ? 'Satz' : 'Durchgang' }} überspringen.
                    </p>
                    <button
                      v-if="currentEasier"
                      type="button"
                      class="tm-button tm-secondary"
                      @click="replaceCurrentExercise"
                    >
                      {{ currentEasier.name }} als leichtere Variante wählen
                    </button>
                  </div>
                  <dialog
                    ref="workoutInstructions"
                    class="tm-card tm-plan-dialog tm-workout-instruction-dialog"
                    aria-labelledby="workout-instruction-title"
                  >
                    <div class="tm-sectionhead tm-workout-dialog-heading">
                      <h2 id="workout-instruction-title">
                        Ausführung und Hinweise
                      </h2>
                      <button
                        type="button"
                        class="tm-button tm-outline"
                        autofocus
                        @click="$refs.workoutInstructions.close()"
                      >
                        Zurück zum Training
                      </button>
                    </div>
                    <p v-if="!currentExerciseSteps.length">
                      {{ currentExercise.description || 'Für diese Übung ist keine Beschreibung hinterlegt.' }}
                    </p>
                    <p v-if="currentExercise.specialFeatures">
                      {{ currentExercise.specialFeatures }}
                    </p>
                    <exercise-steps
                      v-if="currentExerciseSteps.length"
                      :steps="currentExerciseSteps"
                      :exercise-name="currentExercise.name"
                    />
                    <exercise-equipment
                      :required="currentExerciseProfile?.requiredEquipment"
                      :interchangeable="currentExerciseProfile?.alternativeEquipment"
                      :optional="currentExerciseProfile?.optionalEquipment"
                      :settings="currentWorkoutDeviceSettings"
                    />
                  </dialog>
                </div>
                <form
                  class="tm-card tm-workout-entry"
                  aria-label="Durchgang erfassen"
                  @submit.prevent="logSet"
                >
                  <h3 class="tm-workout-stage">
                    {{ workoutStage }}
                  </h3>
                  <p v-if="currentTreadmill && showPreparation">
                    {{ currentStartCue }}
                  </p>
                  <p v-if="!secondsLeft && intervalStartedAt === null && !durationMeasured && currentExercise.duration != null">
                    Starte die Zeit, sobald du mit der Übung beginnst.
                  </p>
                  <p v-else-if="intervalStartedAt !== null">
                    Übernimm die gemessene Zeit, sobald du den Durchgang beendet hast.
                  </p>
                  <p v-else-if="!secondsLeft && durationMeasured">
                    Prüfe die gemessene Dauer und speichere den Durchgang.
                  </p>
                  <details
                    v-if="currentMeasuredDeviceFields.length"
                    class="tm-performed"
                  >
                    <summary>Geräteeinstellungen für diesen Durchgang</summary>
                    <p>Übernimm nur Werte, die du am Gerät eingestellt oder abgelesen hast.</p>
                    <p v-if="currentMeasuredDeviceFields.some(field => field.measurement.role === 'pace')">
                      Trage bei der Geschwindigkeit den Durchschnitt für diesen Durchgang ein.
                    </p>
                    <p v-if="currentExercise.deviceTargets && deviceMeasurementLabels(currentExerciseProfile, currentExercise.deviceTargets).length">
                      Geplant: {{ deviceMeasurementLabels(currentExerciseProfile, currentExercise.deviceTargets).join(' · ') }}
                    </p>
                    <device-measurement-fields
                      :fields="currentMeasuredDeviceFields"
                      :values="performed.deviceMeasurements"
                      @update="performed.deviceMeasurements = $event"
                    />
                  </details>
                  <p v-if="currentExercise.reps != null && [currentExercise.lift, currentExercise.hold, currentExercise.lower].some(value => value != null)">
                    Pro Wiederholung: {{ currentExercise.lift ?? 0 }} s heben · {{ currentExercise.hold ?? 0 }} s halten · {{ currentExercise.lower ?? 0 }} s senken.
                  </p>
                  <p
                    v-if="intervalStartedAt !== null"
                    role="timer"
                    aria-label="Durchgangszeit"
                  >
                    Zeit: {{ beginnerWorkout ? beginnerMeasure({ duration: intervalElapsed }) : intervalElapsed + ' s' }} · Ziel: {{ beginnerWorkout ? beginnerMeasure({ duration: targetDuration(currentExercise) }) : targetDuration(currentExercise) + ' s' }}<template v-if="exercisePosition(currentExercise).eachSide">
                      für beide Seiten
                    </template>
                  </p>
                  <p v-if="intervalStartedAt !== null && exercisePosition(currentExercise).eachSide && intervalElapsed >= currentExercise.duration && intervalElapsed < targetDuration(currentExercise)">
                    Die Hälfte der Zeit ist erreicht. Wechsle zur anderen Seite.
                  </p>
                  <div
                    v-if="secondsLeft || (currentExercise.duration != null && !durationMeasured)"
                    class="tm-record-actions"
                  >
                    <button
                      v-if="secondsLeft"
                      ref="workoutPrimary"
                      type="button"
                      class="tm-button tm-primary"
                      @click="endWorkoutPause"
                    >
                      Pause beenden
                    </button>
                    <button
                      v-else-if="intervalStartedAt !== null"
                      ref="workoutPrimary"
                      type="button"
                      class="tm-button tm-primary"
                      @click="captureInterval"
                    >
                      Gemessene Zeit übernehmen
                    </button>
                    <button
                      v-else
                      ref="workoutPrimary"
                      type="button"
                      class="tm-button tm-primary"
                      @click="startInterval"
                    >
                      Zeit starten
                    </button>
                  </div>
                  <details
                    v-if="currentTreadmill && intervalStartedAt === null && !secondsLeft && !durationMeasured"
                    class="tm-performed"
                  >
                    <summary>Tempo und Steigung vor dem Start</summary>
                    <button
                      v-if="plannedTreadmillStart.speed !== null || plannedTreadmillStart.incline !== null"
                      type="button"
                      class="tm-button tm-outline"
                      @click="treadmillPhases = [{ at: 0, ...plannedTreadmillStart }]"
                    >
                      Geplante Startwerte bestätigen
                    </button>
                    <treadmill-phases
                      v-model:phases="treadmillPhases"
                      :duration="currentExercise.duration"
                      setup-only
                    />
                  </details>
                  <details
                    v-if="currentExercise.duration != null && intervalStartedAt === null && !secondsLeft"
                    class="tm-performed"
                  >
                    <summary>Dauer manuell eintragen</summary>
                    <label>{{ currentTreadmill ? 'Tatsächliche Dauer (Sekunden)' : exercisePosition(currentExercise).eachSide ? 'Dauer für beide Seiten zusammen (s)' : 'Dauer (s)' }}
                      <input
                        :value="durationMeasured ? performed.duration : ''"
                        type="number"
                        min="1"
                        max="86400"
                        @input="enterWorkoutDuration"
                      >
                    </label>
                  </details>
                  <treadmill-phases
                    v-if="currentTreadmill && durationMeasured && !secondsLeft"
                    v-model:phases="treadmillPhases"
                    :duration="Number(performed.duration) || currentExercise.duration"
                    :elapsed="intervalElapsed"
                    :invalid="!validTreadmillLog"
                  />
                  <details
                    v-if="!secondsLeft && (currentExercise.duration == null || durationMeasured)"
                    ref="performedDetails"
                    class="tm-performed"
                  >
                    <summary>{{ currentTreadmill ? 'Strecke und Anstrengung (optional)' : currentExercise.duration == null ? 'Werte für diesen Satz ändern' : 'Weitere Angaben zum Durchgang' }}</summary>
                    <div class="tm-fields">
                      <label v-if="currentExercise.measurement === 'cardio'">Strecke (m), optional
                        <input
                          :value="performed.distance"
                          type="number"
                          min="0"
                          max="1000000"
                          step="0.01"
                          @input="performed.distance = $event.target.value === '' ? null : $event.target.valueAsNumber"
                        >
                      </label>
                      <label v-if="currentExercise.duration == null">Wiederholungen<input
                        v-model.number="performed.reps"
                        type="number"
                        min="1"
                        max="1000"
                        required
                      ></label>
                      <label v-if="currentExercise.duration == null">Gewicht (kg)<input
                        v-model.number="performed.weight"
                        type="number"
                        min="0"
                        max="9999"
                        step="0.01"
                        required
                      ></label>
                      <label>Anstrengung
                        <select
                          v-model.number="performed.effort"
                          aria-describedby="effort-guide"
                        >
                          <option :value="null">Optional</option><option
                            v-for="score in 10"
                            :key="score"
                            :value="score"
                          >{{ score }}/10</option>
                        </select>
                        <span id="effort-guide">1: sehr leicht · 5: mittel · 10: maximal</span>
                      </label>
                    </div>
                    <training-measurement-fields
                      :show-response="false"
                      :show-rest="currentSetNumber > 1"
                      :kind="currentMeasurementKind"
                      :values="performed.analysis ?? {}"
                      :catalog="catalog"
                      :choose-group="!currentComparisonGroup || currentComparisonGroup === 'strength'"
                      @update="performed.analysis = $event"
                    />
                  </details>
                  <label v-if="!secondsLeft && (currentExercise.duration == null || durationMeasured)">
                    {{ currentExercise.duration == null ? 'Wie war die Belastung bei diesem Satz?' : 'Wie war die Belastung bei diesem Durchgang?' }}
                    <select
                      :value="performed.analysis?.response ?? ''"
                      @change="performed.analysis = { ...performed.analysis, response: $event.target.value || null }"
                    >
                      <option value="">Optional</option>
                      <option
                        v-for="(label, value) in loadResponses"
                        :key="value"
                        :value="value"
                      >{{ label }}</option>
                    </select>
                  </label>
                  <div
                    v-if="!secondsLeft && (currentExercise.duration == null || durationMeasured)"
                    class="tm-record-actions"
                  >
                    <div>
                      <strong v-if="displayPreparedValue || (!session.guided && currentExercise.duration == null)">{{ currentExercise.duration != null ? 'Erfasste Dauer' : 'Wert beim Erfassen' }}: {{ measureText(performed) }}<template v-if="performed.weight"> · {{ formatNumber(performed.weight) }} kg</template></strong>
                    </div>
                    <button
                      ref="workoutPrimary"
                      class="tm-button tm-primary"
                      type="submit"
                      :disabled="!canLogSet"
                    >
                      <b-icon
                        aria-hidden="true"
                        icon="check2"
                      /> {{ currentExercise.duration == null ? 'Satz erfassen' : 'Durchgang erfassen' }}
                    </button>
                  </div>
                </form>
              </div>
            </template>
            <section
              v-else
              class="tm-card tm-workout-finish"
              aria-label="Training abschließen"
            >
              <h3>{{ session.skipped.length ? 'Training abschließen' : 'Dein Training ist erfasst' }}</h3>
              <p>Schließe es ab, um das Ergebnis im Verlauf zu sehen.</p>
              <div class="tm-item-actions">
                <button
                  ref="finishWorkoutButton"
                  class="tm-button tm-primary"
                  type="button"
                  :disabled="!canFinishWorkout"
                  @click="requestFinish"
                >
                  Einheit abschließen
                </button>
                <button
                  v-if="session.guided"
                  type="button"
                  class="tm-button tm-outline"
                  @click="$refs.feedbackDialog.showModal()"
                >
                  Rückmeldung zur Einheit
                </button>
              </div>
            </section>
            <div class="tm-item-actions tm-workout-management">
              <button
                type="button"
                class="tm-button tm-outline"
                @click="$refs.workoutActions.showModal()"
              >
                Training verwalten
              </button>
              <button
                type="button"
                class="tm-button tm-outline"
                @click="$refs.workoutOverview.showModal()"
              >
                Übungen dieser Einheit
              </button>
            </div>
            <dialog
              ref="workoutActions"
              class="tm-card tm-plan-dialog"
              aria-label="Training verwalten"
            >
              <h2>Training verwalten</h2>
              <div class="tm-workout-dialog-actions">
                <button
                  v-if="currentExercise && intervalStartedAt === null"
                  class="tm-button tm-outline"
                  type="button"
                  @click="$refs.workoutActions.close(); skipSet()"
                >
                  {{ session.guided && currentExercise.sets === 1 ? 'Diese Übung überspringen' : currentExercise.duration != null ? 'Durchgang überspringen' : 'Satz überspringen' }}
                </button>
                <button
                  v-if="session.skipped.length"
                  class="tm-button tm-outline"
                  type="button"
                  @click="$refs.workoutActions.close(); undoSkip()"
                >
                  Überspringen rückgängig
                </button>
                <button
                  v-if="session.logs.length"
                  class="tm-button tm-outline"
                  type="button"
                  @click="$refs.workoutActions.close(); undoSet()"
                >
                  {{ lastRecordedSet.duration != null ? 'Letzten Durchgang zurücknehmen' : 'Letzten Satz zurücknehmen' }}
                </button>
                <button
                  v-if="session.guided && currentExercise"
                  type="button"
                  class="tm-button tm-outline"
                  @click="$refs.workoutActions.close(); $refs.feedbackDialog.showModal()"
                >
                  Rückmeldung zur Einheit
                </button>
                <button
                  v-if="currentExercise && canFinishWorkout"
                  type="button"
                  class="tm-button tm-secondary"
                  @click="$refs.workoutActions.close(); requestFinish()"
                >
                  Einheit vorzeitig abschließen
                </button>
                <button
                  type="button"
                  class="tm-button tm-outline"
                  @click="$refs.workoutActions.close(); $refs.discardDetails.showModal()"
                >
                  Einheit verwerfen
                </button>
                <button
                  type="button"
                  class="tm-button tm-outline"
                  @click="$refs.workoutActions.close()"
                >
                  Zurück zum Training
                </button>
              </div>
            </dialog>
            <dialog
              v-if="session.guided"
              ref="feedbackDialog"
              class="tm-card tm-plan-dialog"
              aria-label="Rückmeldung zur Einheit"
            >
              <h2>Rückmeldung zur Einheit</h2>
              <fieldset class="tm-fields">
                <label>Dein Eindruck
                  <select v-model="session.feedback">
                    <option :value="null">Noch keine Angabe</option>
                    <option value="good">Ich bin gut zurechtgekommen</option>
                    <option value="hard">Es war zu anstrengend</option>
                    <option value="unsure">Ich war bei der Ausführung unsicher</option>
                  </select>
                </label>
                <label v-if="session.feedback === 'unsure' || session.feedback === 'hard'">Bei welcher Übung?
                  <select v-model="session.feedbackExercise">
                    <option :value="null">Die Einheit insgesamt</option>
                    <option
                      v-for="exercise in session.items"
                      :key="exercise.id"
                      :value="exercise.id"
                    >{{ exercise.name }}</option>
                  </select>
                </label>
              </fieldset>
              <div class="tm-item-actions">
                <button
                  type="button"
                  class="tm-button tm-secondary"
                  @click="$refs.feedbackDialog.close()"
                >
                  Zurück zum Training
                </button>
                <button
                  v-if="session.feedback"
                  type="button"
                  class="tm-button tm-primary"
                  @click="$refs.feedbackDialog.close(); requestFinish()"
                >
                  {{ session.logs.length ? 'Einheit abschließen' : 'Beenden und Rückmeldung speichern' }}
                </button>
              </div>
            </dialog>
            <dialog
              v-if="confirmFinish"
              ref="finishDialog"
              class="tm-card tm-plan-dialog"
              aria-label="Training unvollständig speichern"
              @close="confirmFinish = false"
            >
              <h2>Training unvollständig speichern?</h2>
              <p v-if="openSets">
                {{ unfinishedWorkoutText(openSets, 'offen') }}
              </p>
              <p v-if="session.skipped.length">
                {{ unfinishedWorkoutText(session.skipped.length, 'übersprungen') }}
              </p>
              <div class="tm-item-actions">
                <button
                  type="button"
                  class="tm-button tm-secondary"
                  autofocus
                  @click="$refs.finishDialog.close()"
                >
                  Weiter trainieren
                </button>
                <button
                  type="button"
                  class="tm-button tm-primary"
                  @click="finishWorkout"
                >
                  Unvollständig speichern
                </button>
              </div>
            </dialog>
            <dialog
              ref="discardDetails"
              class="tm-card tm-plan-dialog"
              aria-label="Einheit verwerfen"
            >
              <h2>Einheit verwerfen?</h2>
              <p v-if="session.logs.length">
                Dabei werden die Aufzeichnungen dieses Trainings gelöscht.
              </p>
              <div class="tm-item-actions">
                <button
                  type="button"
                  class="tm-button tm-secondary"
                  autofocus
                  @click="$refs.discardDetails.close()"
                >
                  Weiter trainieren
                </button>
                <button
                  type="button"
                  class="tm-button tm-outline"
                  @click="$refs.discardDetails.close(); discardWorkout()"
                >
                  Einheit verwerfen
                </button>
              </div>
            </dialog>
          </section>
          <dialog
            ref="workoutOverview"
            class="tm-card tm-plan-dialog tm-workout-overview"
            aria-label="Übungen dieser Einheit"
          >
            <div class="tm-workout-queue">
              <h2>Übungen dieser Einheit</h2>
              <ol class="tm-unit-preview">
                <li
                  v-for="step in workoutQueue"
                  :key="step.exercise.id"
                  :aria-current="step.active ? 'step' : null"
                >
                  <strong>{{ step.exercise.name }}</strong>
                  <span>{{ step.completed }} von {{ step.exercise.sets }} {{ step.exercise.duration == null ? 'Sätzen' : 'Durchgängen' }}</span>
                </li>
              </ol>
            </div>
            <workout-set-editor
              v-if="session.logs.length"
              :label="session.items.every(item => item.duration != null) ? 'Erfasste Durchgänge bearbeiten' : 'Erfasste Sätze bearbeiten'"
              :logs="session.logs"
              :items="session.items"
              :catalog="catalog"
              @update="(index, values) => updateLoggedSet(session, index, values)"
            />
            <button
              type="button"
              class="tm-button tm-secondary"
              @click="$refs.workoutOverview.close()"
            >
              Zurück zum Training
            </button>
          </dialog>
        </div>
      </template>

      <template v-if="section === 'history' && authenticated">
        <p
          v-if="demoSaveMessage"
          class="tm-card"
          role="status"
        >
          {{ demoSaveMessage }}
        </p>
        <section
          v-if="workspaceReady && historyProgram"
          class="tm-card"
          aria-labelledby="plan-progress-title"
        >
          <h2 id="plan-progress-title">
            {{ historyProgram.name }}
          </h2>
          <p v-if="planPurpose(historyProgram)">
            <strong>Planziel</strong> · {{ planPurpose(historyProgram) }}
          </p>
          <p v-else-if="!historyProgram.archived">
            Für diesen Plan ist noch kein Ziel festgehalten.
          </p>
          <p v-if="historyProgram.archived">
            Der Plan wurde entfernt. Seine Einheiten und Messungen sind weiterhin im Verlauf.
          </p>
          <section
            v-if="planReview"
            class="tm-plan-result"
            aria-label="Was jetzt sinnvoll ist"
          >
            <template v-if="planReview.measurements">
              <h3>Deine Messziele</h3>
              <ul>
                <li
                  v-for="measurement in planReview.measurements"
                  :key="measurement.goalId"
                >
                  <strong>{{ measurement.goalName }} · {{ measurement.title }}</strong>
                  <p>{{ measurement.reason }}</p>
                  <button
                    type="button"
                    class="tm-button tm-outline"
                    @click="$refs.historyPerformance.openGoalFromReview(measurement.goalId)"
                  >
                    Messung und Vergleich ansehen
                  </button>
                </li>
              </ul>
            </template>
            <template v-else>
              <h3>{{ planReview.title }}</h3>
              <p>{{ planReview.reason }}</p>
            </template>
            <button
              v-if="['stopped', 'partial'].includes(planReview.kind) && latestPlanResult"
              type="button"
              class="tm-button tm-outline"
              @click="openLatestPlanResult"
            >
              Gespeicherte Einträge ansehen
            </button>
            <app-link
              v-if="['start', 'missing'].includes(planReview.kind)"
              class="tm-button tm-outline"
              :to="{ path: '/kalender', query: { plan: historyProgram.id } }"
            >
              Trainingstage im Kalender prüfen
            </app-link>
          </section>
          <p>{{ historyProgramEntries.length }} {{ historyProgramEntries.length === 1 ? 'erfasste Einheit' : 'erfasste Einheiten' }} · {{ historyProgramSets }} {{ historyProgramSets === 1 ? 'Aufzeichnung' : 'Aufzeichnungen' }} · {{ historyProgramMeasurements }} {{ historyProgramMeasurements === 1 ? 'Referenzmessung' : 'Referenzmessungen' }}</p>
          <div
            v-if="latestPlanResult"
            class="tm-plan-result"
          >
            <h3>Deine letzte Einheit</h3>
            <p><strong>{{ latestPlanResult.entry.name }}</strong> · {{ dateLabel(latestPlanResult.entry.finishedAt) }}</p>
            <p v-if="latestPlanResult.scheduled">
              {{ latestPlanResult.recorded }} von {{ latestPlanResult.scheduled }} geplanten Sätzen oder Durchgängen erfasst.
            </p>
            <p v-else>
              {{ latestPlanResult.entry.logs.length }} Sätze oder Durchgänge erfasst.
            </p>
            <p v-if="latestPlanResult.entry.incomplete">
              Du hast die Einheit teilweise gespeichert. Öffne das Protokoll, um zu sehen, welche Übungen erfasst wurden.
            </p>
            <button
              type="button"
              class="tm-button tm-outline"
              @click="openLatestPlanResult"
            >
              Letztes Trainingsprotokoll öffnen
            </button>
          </div>
          <p v-if="historyProgramMeasurements === 1 && !historyProgram.archived">
            Ein Ausgangswert ist erfasst. Eine spätere Messung nach denselben Vorgaben schafft die Grundlage für einen Vergleich.
          </p>
          <div class="tm-item-actions">
            <app-link
              v-if="!historyProgram.archived && !historyProgramGoals.length && historyProgram.prescriptionGoal"
              class="tm-button tm-primary"
              :to="{ path: '/trainingsplaene', query: { plan: historyProgram.id, ansicht: 'goals', messziel: '1' } }"
            >
              {{ ['weight-loss', 'weight-gain'].includes(historyProgram.prescriptionGoal) ? 'Gewichtsverlauf einrichten' : 'Messung für dieses Ziel wählen' }}
            </app-link>
            <button
              v-else-if="!historyProgram.archived || historyProgramGoals.length"
              type="button"
              class="tm-button tm-primary"
              @click="$refs.historyPerformance.openFromHistory()"
            >
              {{ historyProgramMeasurements ? 'Messungen und Entwicklung ansehen' : historyProgramGoals.length ? 'Erste Messung eintragen' : 'Vergleichsmessung für diesen Plan vorbereiten' }}
            </button>
            <app-link
              v-if="!historyProgram.archived"
              class="tm-link"
              :to="{ path: '/trainingsplaene', query: { plan: historyProgram.id } }"
            >
              Planziel und Übungen ansehen
            </app-link>
            <app-link
              class="tm-link"
              to="/verlauf"
            >
              Gesamtverlauf
            </app-link>
          </div>
        </section>
        <section
          v-if="workspaceReady && !historyProgram"
          class="tm-card tm-history-next"
          aria-labelledby="history-next-title"
        >
          <h2 id="history-next-title">
            {{ historyNext.heading }}
          </h2>
          <p v-if="planPurpose(activeProgram) || guidanceGoalLabel">
            Dein Ziel · {{ planPurpose(activeProgram) || guidanceGoalLabel }}
          </p>
          <p>{{ historyNext.description }}</p>
          <p v-if="historyNext.evidence">
            {{ historyNext.evidence }}
          </p>
          <div class="tm-item-actions">
            <app-link
              v-if="historyNext.route"
              class="tm-button tm-primary"
              :to="historyNext.route"
            >
              {{ historyNext.action }}
            </app-link>
            <button
              v-else
              class="tm-button tm-primary"
              type="button"
              @click="openHistoryNext"
            >
              {{ historyNext.action }}
            </button>
            <button
              v-if="historyMeasurementTemplate && !session && historyNext.route"
              class="tm-button tm-secondary"
              type="button"
              @click="$refs.historyPerformance.openFromHistory(historyMeasurementTemplate.id)"
            >
              {{ historyMeasurementTemplate.label }}
            </button>
            <app-link
              v-if="postWorkoutAlternative && !session"
              class="tm-button tm-secondary"
              :to="{ path: '/uebungen', query: { suche: postWorkoutAlternative.name, anleitung: postWorkoutAlternative.id } }"
            >
              Leichtere Variante ansehen · {{ postWorkoutAlternative.name }}
            </app-link>
            <app-link
              v-if="planPurpose(activeProgram)"
              class="tm-link"
              :to="{ path: '/verlauf', query: { plan: activeProgram.id } }"
            >
              Fortschritt zu diesem Plan ansehen
            </app-link>
          </div>
        </section>
        <training-load-evidence
          v-if="workspaceReady && !historyProgram && historyEntries.length"
          :goals="performanceGoals"
          :history="historyEntries"
          :now="now"
          :revision="revision"
        />
        <body-measurement-history
          v-if="trainingProfile && (trainingProfile.records.length || historyProgram)"
          :fields="trainingProfile.fields"
          :records="trainingProfile.records"
          :baseline-date="historyProgramEntries.length && historyProgram ? localTrainingDate(historyProgramEntries.at(-1).startedAt) : ''"
        />
        <p
          v-else-if="profileLoading"
          role="status"
        >
          Körpermaße werden geladen.
        </p>
        <div
          v-else-if="profileError"
          class="tm-card"
          role="alert"
        >
          <p>Die Körpermaße konnten nicht geladen werden.</p>
          <button
            type="button"
            class="tm-button tm-outline"
            @click="loadTrainingProfile"
          >
            Erneut laden
          </button>
        </div>
        <performance-analysis
          v-if="workspaceReady"
          ref="historyPerformance"
          :goals="performanceGoals"
          :saved-goal-ids="savedPerformanceGoalIds"
          :profile-records="trainingProfile?.records ?? []"
          :history="historyEntries"
          :plan="historyProgram"
          :open-setup="$route.query.messziel === '1'"
          :programs="programs"
          :catalog="catalog"
          :now="now"
          @update="performanceGoals = $event"
        />
        <section
          v-if="historyWeekProgram || (!historyProgram && visibleHistory.length)"
          class="tm-card tm-weekly-goal"
          aria-label="Wochenziel"
        >
          <template v-if="historyWeekProgram">
            <div class="tm-weekly-plan">
              <h2>Wochenziel aus deinem Trainingsplan</h2>
              <p v-if="weekSchedule.length">
                <strong>{{ completedScheduledThisWeek }} von {{ weekSchedule.length }}</strong>
                {{ weekSchedule.length === 1 ? 'geplanter Einheit' : 'geplanten Einheiten' }} abgeschlossen
              </p>
              <p v-else>
                Für diese Woche sind keine Einheiten geplant.
              </p>
              <p>{{ historyWeekProgram.name }}</p>
            </div>
            <progress
              v-if="weekSchedule.length"
              :value="completedScheduledThisWeek"
              :max="weekSchedule.length"
              aria-label="Stand des Wochenziels"
            />
          </template>
          <template v-else>
            <div>
              <h2>Wochenziel</h2>
              <p>{{ completedThisWeek }} {{ completedThisWeek === 1 ? 'abgeschlossene Einheit' : 'abgeschlossene Einheiten' }} diese Woche<span v-if="weeklyGoal"> · Ziel: {{ weeklyGoal }}</span></p>
            </div>
            <label>Einheiten pro Woche
              <select
                v-model.number="weeklyGoal"
                aria-label="Einheiten pro Woche"
              >
                <option :value="0">Kein Ziel festgelegt</option>
                <option
                  v-for="goal in 7"
                  :key="goal"
                  :value="goal"
                >{{ goal }}</option>
              </select>
            </label>
            <progress
              v-if="weeklyGoal"
              :value="Math.min(completedThisWeek, weeklyGoal)"
              :max="weeklyGoal"
              aria-label="Stand des Wochenziels"
            />
          </template>
        </section>
        <training-comparison
          v-if="(visibleHistory.length || historyBlockPrograms.length || historyWeekProgram) && !catalogLoading"
          :programs="historyBlockPrograms"
          :active-program="historyWeekProgram"
          :fixed-program="historyProgram"
          :calendar-versions="calendarVersions"
          :history="visibleHistory"
          :catalog="catalog"
          :now="now"
          :compact="!visibleHistory.length"
        />
        <section
          v-if="visibleHistory.length"
          class="tm-card"
          aria-label="Dein Training im Überblick"
        >
          <h2>Dein Training im Überblick</h2>
          <p>Zuletzt trainiert am {{ dateLabel(visibleHistory[0].finishedAt) }}.</p>
          <p>
            {{ visibleHistory[0].name }} · {{ visibleHistory[0].logs.length }} {{ visibleHistory[0].logs.length === 1 ? 'Aufzeichnung' : 'Aufzeichnungen' }}<template v-if="visibleHistory[0].incomplete">
              · teilweise absolviert
            </template>
          </p>
          <button
            v-if="!session && !visibleHistory[0].guided && canStart(visibleHistory[0])"
            type="button"
            class="tm-button tm-secondary"
            @click="repeatLastWorkout"
          >
            Letzte Einheit wiederholen
          </button>
        </section>
        <section
          v-if="visibleHistory.length"
          class="tm-card"
          aria-label="Trainingskonstanz"
        >
          <h2>Wie regelmäßig du trainierst</h2>
          <ul class="tm-consistency">
            <li
              v-for="week in pastWeeks"
              :key="week.start"
            >
              <span>Woche ab {{ shortDate(week.start) }}</span>
              <meter
                min="0"
                :max="Math.max(1, ...pastWeeks.map(entry => entry.count))"
                :value="week.count"
                :aria-label="'Einheiten ab ' + shortDate(week.start)"
              />
              <strong>{{ week.count }}</strong>
            </li>
          </ul>
        </section>
        <training-block-progress
          v-if="historyBlockPrograms.length"
          :programs="historyBlockPrograms"
          :active-id="activeProgramId"
          :initial-id="planFromRoute"
          :history="visibleHistory"
        />
        <section
          v-if="visibleHistory.length"
          class="tm-card tm-history-filter"
          aria-label="Verlauf filtern"
        >
          <p v-if="historyBlockPrograms.length">
            Diese Filter gelten für das Trainingsprotokoll und den Vergleich pro Übung.
          </p>
          <label>Plan oder Übung suchen<input
            v-model.trim="historyQuery"
            type="search"
            placeholder="z. B. Rudern"
          ></label>
          <label>Zeitraum
            <select v-model.number="historyDays">
              <option :value="0">Gesamter Verlauf</option>
              <option :value="28">Letzte 4 Wochen</option>
              <option :value="90">Letzte 3 Monate</option>
            </select>
          </label>
        </section>
        <exercise-progress
          v-if="filteredHistory.some(entry => entry.logs.length)"
          :history="filteredHistory"
        />
        <p
          v-if="visibleHistory.length && !filteredHistory.length"
          class="tm-card"
          role="status"
        >
          Für diese Suche und den gewählten Zeitraum gibt es keine Einträge.
        </p>
        <article
          v-for="entry in filteredHistory"
          :id="'training-record-' + entry.startedAt"
          :key="entry.startedAt"
          tabindex="-1"
          class="tm-card tm-history"
        >
          <p class="tm-date">
            {{ dateLabel(entry.finishedAt) }}
          </p>
          <h2>{{ entry.name }}</h2>
          <p v-if="entry.programObjective">
            Planziel beim Training · {{ entry.programObjective }}
          </p>
          <app-link
            v-if="entry.programId && !historyProgram"
            class="tm-link"
            :to="{ path: '/verlauf', query: { plan: entry.programId } }"
          >
            Verlauf zu {{ entry.programName || 'diesem Plan' }}
          </app-link>
          <p
            v-if="entry.incomplete"
            class="tm-chip"
          >
            Teilweise absolviert
          </p>
          <p v-if="entry.logs.length">
            {{ entry.logs.length }} {{ entry.logs.length === 1 ? 'Aufzeichnung' : 'Aufzeichnungen' }}
            <template v-if="repetitions(entry.logs)">
              · {{ repetitions(entry.logs) }} Wdh.
            </template>
            <template v-if="totalMeasure(entry.logs, 'duration')">
              · {{ formatNumber(totalMeasure(entry.logs, 'duration')) }} s
            </template>
            <template v-if="totalMeasure(entry.logs, 'distance')">
              · {{ formatNumber(totalMeasure(entry.logs, 'distance')) }} m
            </template>
            <template v-if="volume(entry.logs) > 0">
              · {{ formatNumber(volume(entry.logs)) }} kg bewegtes Gewicht
            </template>
          </p>
          <p v-else>
            Zu diesem Eintrag sind keine einzelnen Messwerte vorhanden.
          </p>
          <p
            v-for="change in exerciseReplacements(entry)"
            :key="change.index"
          >
            {{ change.actual.name }} wurde statt {{ change.planned.name }} ausgeführt.
            <template v-if="change.planned.trainingPurpose">
              Ursprünglicher Übungszweck · {{ change.planned.trainingPurpose }}
            </template>
          </p>
          <p v-if="entry.comment">
            {{ entry.comment }}
          </p>
          <details v-if="entry.logs.length">
            <summary>Trainingsprotokoll</summary>
            <ul>
              <li
                v-for="(set, index) in entry.logs"
                :key="index"
              >
                {{ set.name }}<template v-if="set.reps != null || set.duration != null">
                  · {{ measureText(set) }}
                </template>
                <template v-else-if="set.distance != null">
                  · {{ formatNumber(set.distance) }} m
                </template>
                <template v-if="set.weight">
                  · {{ formatNumber(set.weight) }} kg
                </template>
                <template v-if="set.effort">
                  · Anstrengung {{ set.effort }}/10
                </template>
                <p
                  v-for="setting in loggedDeviceMeasurements(entry, set)"
                  :key="setting"
                >
                  {{ setting }}
                </p>
                <ol
                  v-if="set.treadmillPhases?.length"
                  aria-label="Tempo und Steigung im Zeitverlauf"
                >
                  <li
                    v-for="(phase, phaseIndex) in set.treadmillPhases"
                    :key="phase.at"
                  >
                    Ab {{ phase.at }} s bis {{ set.treadmillPhases[phaseIndex + 1]?.at ?? set.duration }} s<span v-if="phase.speed != null"> · {{ formatNumber(phase.speed) }} km/h</span><span v-if="phase.incline != null"> · {{ formatNumber(phase.incline) }} % Steigung</span>
                  </li>
                </ol>
              </li>
            </ul>
          </details>
          <workout-set-editor
            label="Satzprotokoll korrigieren"
            :logs="entry.logs"
            :items="entry.items"
            :catalog="catalog"
            @update="(index, values) => updateLoggedSet(entry, index, values)"
          />
        </article>
      </template>
    </fieldset>
  </div>
</template>

<script>
import DeviceMeasurementFields from '../components/DeviceMeasurementFields.vue';
import { configurableDeviceSettings, deviceMeasurementLabels } from '../shared/deviceMeasurements';
import TrainingProfile from '../controllers/trainingProfile';
import BodyMeasurementHistory from '../components/BodyMeasurementHistory.vue';
import trainingHero from '../../images/training-hero.webp';
import TrainingCalendar from '../components/TrainingCalendar.vue';
import PlanWorkspace from '../components/PlanWorkspace.vue';
import ExercisePrescription from '../components/ExercisePrescription.vue';
import WorkoutSetEditor from '../components/WorkoutSetEditor.vue';
import TreadmillPhases from '../components/TreadmillPhases.vue';
import { isTreadmill, treadmillStart, validTreadmillPhases, workoutStartCue } from '../shared/treadmill';
import { currentWorkoutSet, defaultsForSet, estimateWorkoutMinutes, measureText, plannedWorkoutSets, targetDuration } from '../shared/workoutSets';
import TrainingMeasurementFields from '../components/TrainingMeasurementFields.vue';
import { comparisonGroup } from '../shared/trainingComparison';
import TrainingLoadEvidence from '../components/TrainingLoadEvidence.vue';
import { loadResponses } from '../shared/loadEvidenceLabels';
import PerformanceAnalysis from '../components/PerformanceAnalysis.vue';
import TrainingComparison from '../components/TrainingComparison.vue';
import ExerciseProgress from '../components/ExerciseProgress.vue';
import TrainingBlockProgress from '../components/TrainingBlockProgress.vue';
import { blockProgramsWithArchive, blockUnitTarget, blockWeekDate, calendarOccurrences, localTrainingDate, occurrenceStatus, plannedBlockItems, scheduledUnits, recordRecurringCalendar } from '../shared/trainingBlocks';
import TrainingWorkspace from '../controllers/trainingWorkspace';
import ExerciseSteps from '../components/ExerciseSteps.vue';
import ExerciseMuscleLoads from '../components/ExerciseMuscleLoads.vue';
import WorkoutMuscleBalance from '../components/WorkoutMuscleBalance.vue';
import { exercisePreview, exerciseSteps } from '../shared/exerciseMedia';
import { entriesForProgram, exercisePurpose, exerciseReplacements } from '../shared/planProgress';
import { isProgramReady, newProgram, planGoalOptions, planItem, trainingUnitExerciseScope, unitTrainingArea, validPrescription, validRecordedRest } from '../shared/workoutPlans';
import { planReviewStep } from '../shared/beginnerPlanReview';
import { goalProgress, filterTrainingHistory, repetitions, trainingWeek, trainingWeeks } from '../shared/trainingProgress';
import ExerciseEquipment from '../components/ExerciseEquipment.vue';
import { equipmentAlternatives } from '../shared/exerciseEquipment';
import ExerciseFilter from '../components/ExerciseFilter.vue';
import { compareWorkspace, describePlanChanges, mergeWorkspace } from '../shared/workspaceMerge';
import BeginnerGuide from '../components/BeginnerGuide.vue';
import { beginnerGoals, beginnerSession, easierExercise, guideFocus, guideGoalName, matchesGuideResult, nextPractice } from '../shared/beginnerGuidance';
import { beginnerMeasure, exercisePosition, setupText } from '../shared/exercisePresentation';
import { exerciseFilterOptions, matchesExercise, matchesExerciseGoal } from '../shared/exerciseSearch';

const libraryGoals = [
  { value: 'home', label: 'Zu Hause' },
  { value: 'equipmentFree', label: 'Ohne Geräte' },
  { value: 'standing', label: 'Im Stehen' },
  { value: 'easier', label: 'Mit leichterer Variante' },
  { value: 'today', label: 'Für heute geplant' },
  { value: 'dumbbell', label: 'Mit Kurzhanteln' },
  { value: 'back', label: 'Rücken trainieren' },
  { value: 'mobility', label: 'Beweglicher werden' }
];

const libraryFilterParameters = { query: 'suche', area: 'bereich', equipment: 'geraet', style: 'form', selectedGoals: 'ziel' };
let libraryReturn = null;

function initialWorkspace() {
  return { plan: { name: 'Mein Training', items: [] }, session: null, history: [], programs: [], activeProgramId: null, weeklyGoal: 0, guidance: null, performanceGoals: [], calendarVersions: [] };
}

export default {
  name: 'HomeView',
  components: {
    BodyMeasurementHistory,
    DeviceMeasurementFields,
    TrainingCalendar, TrainingLoadEvidence, TreadmillPhases, BeginnerGuide, ExerciseEquipment, ExerciseFilter, PlanWorkspace, ExercisePrescription, ExerciseProgress, PerformanceAnalysis, TrainingComparison, TrainingMeasurementFields, TrainingBlockProgress, WorkoutSetEditor, ExerciseSteps, ExerciseMuscleLoads, WorkoutMuscleBalance },
  async beforeRouteLeave(to, from, next) {
    if (!this.authenticated && this.guestWorkoutPending) await this.guestWorkoutPending;
    if (this.hasUnsavedChanges && !this.storageConflict) await this.persist(true);
    if (this.hasUnsavedChanges && !window.confirm('Deine Änderungen sind noch nicht gespeichert. Möchtest du die Seite verlassen?')) {
      next(false);
      return;
    }
    if (this.section === 'library' && to.name === 'Muscle anatomy') {
      libraryReturn = {
        path: from.fullPath, position: window.scrollY, limit: this.exerciseLimit,
        exercise: document.activeElement?.closest('.tm-exercise')?.dataset.exerciseId
      };
    }
    next();
  },
  data() {
    return {
      ...initialWorkspace(),
      guestGuidance: null,
      publicGuideExercises: [],
      guidanceIncrease: null,
      trainingHero,
      confirmFinish: false,
      intervalStartedAt: null,
      intervalCapturedAt: null,
      previousTimedInterval: null,
      catalog: [],
      libraryGoals,
      selectedGoals: [],
      showFilters: false,
      exerciseLimit: 24,
      starterReplacements: {},
      catalogLoading: false,
      publicGuideLoaded: false,
      catalogError: false,
      storageError: '',
      storageConflict: false,
      conflictRemote: null,
      conflictLoading: false,
      conflictError: '',
      conflictDecisions: {},
      conflictSides: [{ key: 'local', label: 'Meine Änderungen' }, { key: 'remote', label: 'Anderes Gerät' }],
      loadResponses,
      workspaceReady: false,
      workspaceAdmin: false,
      historyQuery: '',
      historyDays: 0,
      workspaceLoading: false,
      workspaceGeneration: 0,
      revision: 0,
      savedDocument: '',
      saving: false,
      pendingSave: null,
      saveTimer: null,
      previousDraft: null,
      selectedSavedPlan: '',
      query: typeof this.$route.query.suche === 'string' ? this.$route.query.suche : '',
      area: '',
      trainingProfile: null,
      workspaceAccountId: null,
      profileLoading: false,
      profileError: false,
      profileRequest: 0,
      equipment: '',
      style: '',
      libraryAllExercises: false, lastLibraryAddition: null,
      workoutHelp: false,
      demoResult: null,
      guestResultDismissed: false,
      demoImportStartedAt: null,
      demoSaving: false,
      demoSaved: false,
      guestRestoring: false,
      guestWorkoutSnapshot: null,
      guestWorkoutPending: null,
      guestWorkoutSaveError: false,
      guestWorkoutStored: false,
      demoSaveMessage: '',
      treadmillPhases: [],
      durationMeasured: false,
      performed: { reps: 8, weight: 0, effort: null },
      now: Date.now(),
      clock: null
    };
  },
  computed: {
    section() { return this.$route.meta.workspace; },
    heading() {
      return { overview: 'Deine Trainingsübersicht', guide: 'Begleitet ins Training', library: 'Übungsbibliothek', workout: 'Dein Training', plans: 'Trainingspläne', calendar: 'Trainingskalender', history: 'Trainingsverlauf' }[this.section];
    },
    authenticated() { return this.$store.getters['security/isAuthenticated']; },
    instructionProgram() {
      return this.programs.find(program => program.id === this.$route.query.ausPlan);
    },
    planFromRoute() { return typeof this.$route.query.plan === 'string' ? this.$route.query.plan : ''; },
    blockWeekFromRoute() {
      const week = this.$route.query.woche;
      return typeof week === 'string' && /^\d+$/.test(week) ? Number(week) - 1 : null;
    },
    profileEquipment() {
      const profile = this.trainingProfile;
      return profile ? profile.devices.filter(device => profile.equipment.includes(device.id)).map(device => device.name) : [];
    },
    hasUnsavedChanges() { return this.workspaceReady && JSON.stringify(this.currentDocument()) !== this.savedDocument; },
    changedGroups() {
      if (!this.conflictRemote) return [];
      return compareWorkspace(JSON.parse(this.savedDocument), this.currentDocument(), this.conflictRemote.document)
        .filter(group => group.localChanged || group.remoteChanged);
    },
    canResolveConflict() {
      return this.changedGroups.every(group => !group.conflict || this.conflictDecisions[group.key]);
    },
    activeProgram() { return this.programs.find(program => program.id === this.activeProgramId); },
    starterUnit() {
      return {
        name: 'Beispiel-Einheit',
        items: this.starterExercises.map(exercise => ({
          ...planItem(this.starterReplacements[exercise.id] || exercise),
          ...(!this.authenticated ? { sets: 1 } : {})
        }))
      };
    },
    starterMinutes() { return estimateWorkoutMinutes(this.starterUnit); },
    starterEquipment() {
      return [...new Set(this.starterUnit.items.flatMap(exercise => [...(exercise.requiredEquipment ?? []), ...(exercise.alternativeEquipment ?? [])]))];
    },
    showStarterPreview() { return !this.authenticated || this.$route.query.start === 'beispiel'; },
    guideDevices() {
      return [...new Set(this.exercises.flatMap(exercise => [...(exercise.requiredEquipment ?? []), ...(exercise.alternativeEquipment ?? [])]))];
    },
    guidedProgram() {
      return this.programs.find(program => program.id === this.guidance?.programId && program.type === 'standard' && !program.block);
    },
    lastGuidedWorkout() {
      return this.history.find(entry => this.guidance ? matchesGuideResult(entry, this.guidance) : entry.guided);
    },
    historyMeasurementTemplate() {
      if (!this.historyEntries.length || this.performanceGoals.length) return null;
      return {
        weight: { id: 'weight', label: 'Optional: Körpergewicht beobachten' },
        'weight-loss': { id: 'weight-loss', label: 'Optional: Gewichtsabnahme beobachten' },
        'weight-gain': { id: 'weight-gain', label: 'Optional: Gewichtszunahme beobachten' },
        mobility: { id: 'mobility', label: 'Optional: Bewegungsreichweite festhalten' },
        stretch: { id: 'stretch', label: 'Optional: Dehnübung dokumentieren' }
      }[this.guidance?.goal];
    },
    historyNext() {
      if (this.session) {
        return { heading: 'Deine Einheit läuft', description: 'Setze bei der aktuellen Übung fort. Dort findest du die Anleitung und kannst den nächsten Satz erfassen.', route: '/training', action: 'Laufende Einheit öffnen' };
      }
      const result = this.lastGuidedWorkout;
      if (result?.feedback === 'stopped') {
        return { heading: 'Training wegen Beschwerden beendet', description: 'Öffne das gespeicherte Protokoll. Der Trainingsvorschlag wird aus diesem Abbruch nicht gesteigert.', action: 'Zum Trainingsprotokoll', record: result };
      }
      if (result) {
        const responses = {
          practice: ['Übung zuerst in Ruhe ansehen', 'Du hast gemeldet, dass du bei der Ausführung unsicher warst. Schau dir die Anleitung an und wähle bei Bedarf die leichtere Variante.'],
          shorter: ['Die nächste Einheit kürzer vorbereiten', 'Im Trainingsvorschlag kannst du mit weniger Wiederholungen oder kürzeren Durchgängen weiterüben.'],
          build: ['Über den nächsten kleinen Schritt entscheiden', 'Du hast zu zwei Einheiten mit denselben Vorgaben eine gute Rückmeldung gegeben. Du kannst dieselbe Einheit wiederholen oder im Vorschlag eine Übung etwas steigern.'],
          repeat: ['Mit vertrauten Vorgaben weiterüben', 'Wiederhole den Vorschlag. Erfasse, was du geschafft hast und wie sich die Ausführung angefühlt hat.']
        };
        const [heading, description] = responses[this.guidanceNext || nextPractice(result)] ?? responses.repeat;
        return { heading, description, evidence: this.feedbackSummary(result.feedback) || this.goalProgressText, route: '/einstieg', action: 'Trainingsvorschlag und Anleitung öffnen' };
      }
      if (!this.historyEntries.length && this.activeProgram) {
        const next = this.weekNextTraining;
        return {
          heading: 'Mit deinem Trainingsplan starten',
          description: next ? this.dateLabel(next.date) + ' · ' + next.units.map(unit => unit.name).join(' · ')
            : 'Öffne deinen Trainingsplan und wähle einen Termin für die erste Einheit.',
          evidence: 'Vor dem ersten Satz findest du die Übungsanleitung in der Einheit. Erfasse anschließend, was du tatsächlich geschafft hast.',
          route: next?.today ? '/training' : { path: '/trainingsplaene', query: { plan: this.activeProgram.id } },
          action: next?.today ? 'Heutige Einheit und Anleitung ansehen' : 'Trainingsplan und Übungen ansehen'
        };
      }
      if (!this.historyEntries.length) {
        return { heading: 'Ein Ziel wählen und die erste Einheit vorbereiten', description: 'Sag, was du erreichen möchtest, wo du trainierst und welche Ausrüstung du hast. Der Trainingsvorschlag zeigt dir passende Übungen mit Anleitung und Startvorgaben.', route: '/einstieg', action: 'Geführten Einstieg öffnen' };
      }
      if (!this.performanceGoals.length) {
        return { heading: 'Eine Vergleichsmessung für dein Ziel festlegen', description: 'Deine Einheiten und Sätze sind erfasst. Wähle eine Messung, die du unter denselben Bedingungen wiederholen kannst. Damit kannst du später erkennen, ob sich die Leistung für dein Ziel verändert.', action: 'Passende Testvorlage ansehen' };
      }
      return { heading: 'Dein Trainingsziel prüfen', description: 'Öffne dein Ziel, um Referenzmessungen, Vergleichsbedingungen und die verfügbare Auswertung zu sehen. Wenn eine Messung fehlt, kannst du sie dort ergänzen.', action: 'Zu Trainingszielen und Leistung' };
    },
    goalProgressText() {
      const current = goalProgress(this.historyEntries, this.guidance, this.catalog);
      if (!current) return '';
      if (current.kind === 'waiting') return 'Nach zwei abgeschlossenen Einheiten mit diesem Ziel kannst du sie vergleichen.';
      if (current.kind === 'adjusted') return 'Bei ' + current.name + ' war die zweite Einheit bewusst kürzer, weil du zuvor eine hohe Anstrengung gemeldet hast.';
      if (current.kind === 'different') return 'Die Einheiten unterscheiden sich bei den Übungen oder Einstellungen. Vergleiche die Werte im Trainingsprotokoll.';
      if (current.kind === 'practice') return current.sessions === 1
        ? 'Für dieses Ziel hast du eine vollständige Einheit erfasst.'
        : 'Für dieses Ziel hast du ' + current.sessions + ' vollständige Einheiten erfasst.';
      if (!current.difference) return 'Bei ' + current.name + ' hast du unter vergleichbaren Vorgaben denselben Wert erreicht.';
      return current.name + ' · ' + Math.abs(current.difference) + (current.metric === 'duration' ? ' Sekunden' : ' Wiederholungen') +
        (current.difference > 0 ? ' mehr' : ' weniger') + ' als beim vorherigen vergleichbaren Training.';
    },
    guidanceGoalLabel() { return guideGoalName(this.guidance); },
    postWorkoutAlternative() {
      const entry = this.lastGuidedWorkout;
      if (!entry || !['hard', 'unsure'].includes(entry.feedback)) return null;
      const candidates = entry.feedbackExercise
        ? entry.items?.filter(item => item.id === entry.feedbackExercise)
        : entry.items;
      for (const item of candidates ?? []) {
        const profile = this.muscleProfiles[item.id] ?? item;
        const equipment = [...(this.guidance?.equipment ?? []), ...(profile.requiredEquipment ?? [])];
        const alternative = easierExercise(profile, this.exercises, equipment, entry.items ?? [], this.guidance?.place);
        if (alternative) return alternative;
      }
      return null;
    },
    guidanceNext() {
      const matching = this.history.filter(entry => matchesGuideResult(entry, this.guidance || this.guestGuidance));
      return nextPractice(matching[0], matching[1]);
    },
    guidedPreview() {
      const settings = this.guidance || this.guestGuidance;
      const previous = this.history.find(entry => matchesGuideResult(entry, settings));
      return settings && !this.catalogLoading ? beginnerSession(
        this.exercises, settings, previous, this.guidanceNext === 'build' ? this.guidanceIncrease : null
      ) : null;
    },
    guideReturnPath() {
      const settings = this.guestGuidance;
      if (!settings) return '/einstieg';
      const query = new URLSearchParams({ ziel: settings.goal, minuten: settings.minutes, erfahrung: settings.experience });
      settings.equipment.forEach(device => query.append('geraet', device));
      if (settings.place) query.set('ort', settings.place);
      for (const [source, target] of Object.entries(settings.choices ?? {})) query.append('wechsel', source + ':' + target);
      return '/einstieg?' + query.toString();
    },
    guestIntroduction() {
      return {
        library: {
          title: 'Einstiegsübungen ansehen',
          description: 'Öffne eine Übung, um die Ausführung zu sehen. Nach der Anmeldung kannst du den ganzen Katalog durchsuchen und Übungen in deinen Plan übernehmen.',
          action: 'Anmelden und alle Übungen durchsuchen'
        },
        plans: {
          title: 'Deine Trainingswoche planen',
          description: 'Lege fest, wann du trainierst und welche Übungen zu jedem Tag gehören.',
          action: 'Anmelden und Trainingspläne öffnen'
        },
        history: {
          title: 'Deinen Fortschritt ansehen',
          description: 'Sieh deine abgeschlossenen Einheiten und wie sich die Messwerte für dein eigenes Ziel entwickeln.',
          action: 'Anmelden und Verlauf öffnen'
        }
      }[this.section];
    },
    nextStep() {
      if (this.session) return { to: '/training', label: 'Training fortsetzen' };
      if (this.activeProgram && this.todayUnits.length) return { to: '/training', label: 'Heutiges Training öffnen' };
      if (this.activeProgram && !this.hasSchedule) return { to: '/trainingsplaene', label: 'Trainingstage festlegen' };
      if (this.activeProgram) return {
        to: { path: '/trainingsplaene', query: { plan: this.activeProgram.id } },
        label: this.activeProgram.block && !this.nextScheduledTraining ? 'Trainingsblock ansehen' : 'Nächsten Termin ansehen'
      };
      if (this.plan.items.length) return { to: '/training', label: 'Freies Training öffnen' };
      return this.authenticated
        ? { to: '/trainingsplaene', label: 'Zu den Trainingsplänen' }
        : { to: { path: '/login', query: { redirect: '/trainingsplaene' } }, label: 'Anmelden' };
    },
    weekday() { return new Date(this.now).getDay(); },
    blockPrograms() { return blockProgramsWithArchive(this.programs, this.history); },
    todayUnits() { return scheduledUnits(this.activeProgram, this.now); },
    hasSchedule() {
      if (this.activeProgram?.block) return this.activeProgram.block.weeks.some(week => week.units.some(unit => unit.days.length));
      return this.activeProgram?.units.some(unit => unit.days.length);
    },
    canStartToday() {
      return this.workspaceReady && !this.session && this.todayUnits.length === 1
        && !this.unitStatusToday(this.todayUnits[0]) && this.canStart(this.todayUnits[0]);
    },
    nextScheduledTraining() {
      if (!this.hasSchedule) return null;
      const date = new Date(this.now);
      const block = this.activeProgram.block;
      if (block && localTrainingDate(date) < block.start) {
        date.setTime(new Date(block.start + 'T12:00:00').getTime());
        date.setDate(date.getDate() - 1);
      }
      for (let offset = 1; offset <= (block ? block.weeks.length * 7 : 7); offset++) {
        date.setDate(date.getDate() + 1);
        const units = scheduledUnits(this.activeProgram, date);
        if (units.length) return { date, units };
      }
      return null;
    },
    todayLabel() { return this.dateLabel(this.now); },
    planGoalLabels() { return Object.fromEntries(planGoalOptions(this.exercises)); },
    exercises() { return this.catalog.filter(exercise => exercise.selectable !== false); },
    muscleProfiles() {
      return Object.fromEntries(this.catalog.map(exercise => [exercise.id, exercise]));
    },
    starterExercises() {
      if (!this.authenticated) return this.exercises;
      const candidates = this.exercises.filter(exercise =>
        ['Ohne Geräte', 'Trainingsmatte'].includes(exercise.equipment) && exercise.style.split(', ').includes('Eigengewicht')
      );
      const selected = [/^knee-/, /-push$/, /^hip-/]
        .map(pattern => {
          const matching = candidates.filter(exercise => pattern.test(exercise.movement ?? '') && exercise.picture);
          return matching.find(exercise => exercise.beginnerGoal === 'strength') ?? matching[0];
        })
        .filter(Boolean);
      return [...selected, ...candidates.filter(exercise => !selected.includes(exercise))].slice(0, 3);
    },
    areas() { return exerciseFilterOptions(this.exercises, 'area', 'Allgemein'); },
    equipmentOptions() { return exerciseFilterOptions(this.exercises, 'equipment', 'Keine Angabe'); },
    styles() { return exerciseFilterOptions(this.exercises, 'style'); },
    savedPlans() {
      return this.planTargets.filter(target => target.unit.items.length)
        .map(({ unit, id, label }) => ({ ...unit, id, label }));
    },
    selectedImport() {
      return this.savedPlans.find(item => item.id === this.selectedSavedPlan);
    },
    planTargets() {
      return this.programs.flatMap(program => {
        const toPlan = { path: '/trainingsplaene', query: { plan: program.id } };
        const template = program.units.map(unit => ({
          id: unit.id, label: (program.name === unit.name ? unit.name : program.name + ' – ' + unit.name) + (program.block ? ' · Vorlage' : ''), unit, area: unitTrainingArea(unit, program.type), prescriptionGoal: program.prescriptionGoal, returnTo: { ...toPlan, query: { ...toPlan.query, einheit: unit.id } }
        }));
        const weeks = program.block?.weeks.flatMap((week, index) => week.units.map(unit => ({
          id: blockUnitTarget(program.id, index, unit.id), label: program.name + ' – Woche ' + (index + 1) + ' – ' + unit.name, unit, area: unitTrainingArea(unit, program.type), prescriptionGoal: program.prescriptionGoal,
          returnTo: { ...toPlan, query: { ...toPlan.query, woche: String(index + 1), einheit: unit.id, ansicht: 'block' } }
        }))) ?? [];
        return [...weeks, ...template];
      });
    },
    libraryPlanTarget() { return this.planTargets.find(target => target.id === this.exerciseTarget); },
    libraryGoalLabel() { return this.planGoalLabels[this.libraryPlanTarget?.prescriptionGoal]; },
    libraryScope() {
      const target = this.libraryPlanTarget;
      return target ? trainingUnitExerciseScope(this.exercises, target.area, target.prescriptionGoal) : null;
    },
    exerciseTarget() {
      const requested = this.$route.query.unit ?? '';
      return this.planTargets.some(target => target.id === requested) ? requested : '';
    },
    activeFilters() {
      const values = {
        query: this.query, area: this.area, equipment: this.equipment, style: this.style
      };
      return [
        ...this.libraryGoals.filter(choice => this.selectedGoals.includes(choice.value))
          .map(({ value, label }) => ({ key: 'goal:' + value, label })),
        ...Object.entries(values).filter(([, label]) => label).map(([key, label]) => ({ key, label }))
      ];
    },
    filteredExercises() {
      const today = new Set(this.todayUnits.flatMap(unit => unit.items.map(item => item.id)));
      const source = this.libraryScope && !this.libraryAllExercises ? this.libraryScope.exercises : this.exercises;
      return source.filter(exercise => matchesExercise(exercise, this)
        && this.selectedGoals.every(goal => goal === 'today' ? today.has(exercise.id) : matchesExerciseGoal(exercise, goal)));
    },
    equipmentChoices() {
      if (!this.authenticated) return {};
      return Object.fromEntries(this.visibleExercises.filter(exercise => exercise.requiredEquipment?.length)
        .map(exercise => [exercise.id, equipmentAlternatives(exercise, this.exercises)]));
    },
    visibleExercises() {
      if (this.section === 'overview') return this.starterExercises;
      return this.filteredExercises.slice(0, this.exerciseLimit);
    },
    currentStep() { return currentWorkoutSet(this.session); },
    workoutQueue() {
      if (!this.session) return [];
      return this.session.items.map((exercise, index) => ({
        exercise,
        completed: this.session.logs.filter(log => log.slot?.startsWith(index + ':')).length,
        active: this.currentStep?.exerciseIndex === index
      }));
    },
    currentExercise() { return this.currentStep?.exercise ?? null; },
    currentExerciseProfile() {
      const profile = this.muscleProfiles[this.currentExercise?.id];
      return profile && this.currentExercise?.deviceSettings?.length
        ? { ...profile, deviceSettings: this.currentExercise.deviceSettings }
        : profile ?? this.currentExercise;
    },
    currentComparisonGroup() { return comparisonGroup(this.currentExerciseProfile, this.currentExercise); },
    currentMeasurementKind() {
      if ((this.performed.analysis?.group ?? this.currentComparisonGroup) === 'cardio') return 'cardio';
      return this.currentExercise?.duration != null ? 'time' : 'strength';
    },
    beginnerWorkout() { return Boolean(this.session?.guided) || !this.authenticated; },
    showPreparation() {
      return this.currentSetNumber === 1 && this.intervalStartedAt === null && !this.durationMeasured;
    },
    lastRecordedSet() { return this.session?.logs.at(-1); },
    displayPreparedValue() {
      if (this.currentExercise.duration != null) return this.durationMeasured && this.performed.duration !== '';
      return this.performed.reps !== this.currentExercise.reps || this.performed.weight !== this.currentExercise.weight;
    },
    currentExerciseSteps() {
      if (!this.currentExercise) return [];
      return this.currentExerciseProfile.steps ?? exerciseSteps(this.currentExercise);
    },
    workoutStage() {
      if (this.secondsLeft) return 'Pause';
      if (this.intervalStartedAt !== null) return 'Durchgang läuft';
      if (this.currentExercise.duration != null) return this.durationMeasured ? 'Durchgang auswerten' : 'Durchgang starten';
      return 'Satz erfassen';
    },
    currentTreadmill() { return this.currentExercise?.duration != null && isTreadmill(this.currentExerciseProfile); },
    currentEasier() {
      if (!this.currentStep || this.intervalStartedAt !== null ||
        [...this.session.logs.map(log => log.slot), ...this.session.skipped].some(slot => slot?.startsWith(this.currentStep.exerciseIndex + ':'))) return null;
      const settings = this.guidance || this.guestGuidance;
      const equipment = [...new Set([...(settings?.equipment ?? []), ...(this.currentExerciseProfile.requiredEquipment ?? [])])];
      const catalogue = !this.authenticated && this.session.guidanceGoal ? this.publicGuideExercises : this.exercises;
      return easierExercise(this.currentExerciseProfile, catalogue, equipment, this.session.items, settings?.place);
    },
    currentStartCue() { return workoutStartCue(this.currentExerciseProfile); },
    currentWorkoutDeviceSettings() {
      const settings = this.currentExerciseProfile?.deviceSettings ?? [];
      return this.currentTreadmill ? settings.filter(option => option.device !== 'Laufband' ||
        !['Geschwindigkeit (km/h)', 'Steigung (%)'].includes(option.name)) : settings;
    },
    currentMeasuredDeviceFields() {
      return configurableDeviceSettings({ deviceSettings: this.currentWorkoutDeviceSettings });
    },
    plannedTreadmillStart() {
      return treadmillStart(this.currentExerciseProfile, this.currentExercise?.deviceTargets);
    },
    recordedTreadmillPhases() {
      if (!this.currentTreadmill) return [];
      const [start] = this.treadmillPhases;
      return this.treadmillPhases.length === 1 && start.speed === null && start.incline === null ? [] : this.treadmillPhases;
    },
    validTreadmillLog() { return validTreadmillPhases(this.recordedTreadmillPhases, Number(this.performed.duration) || this.currentExercise?.duration); },
    workoutAnnouncement() {
      if (this.section !== 'workout' || !this.session) return '';
      if (!this.currentExercise) return this.canFinishWorkout
        ? 'Alle offenen Durchgänge sind bearbeitet. Du kannst die Einheit abschließen.'
        : 'Du hast nichts erfasst. Wähle eine Rückmeldung oder verwirf die Einheit.';
      const position = this.currentSetNumber + ' von ' + this.currentExercise.sets;
      const label = this.currentExercise.duration == null ? 'Satz ' : 'Durchgang ';
      const next = this.currentExercise.name + ', ' + label + position + '.';
      if (this.secondsLeft) return 'Pause begonnen. Danach ' + next;
      if (this.session.restUntil) return 'Pause beendet. Jetzt ' + next;
      if (this.intervalStartedAt !== null) {
        if (this.intervalElapsed >= targetDuration(this.currentExercise)) return 'Die geplante Zeit ist erreicht.';
        if (exercisePosition(this.currentExercise).eachSide && this.intervalElapsed >= this.currentExercise.duration) {
          return 'Die Hälfte der Zeit ist erreicht. Wechsle zur anderen Seite.';
        }
        return 'Der Timer läuft.';
      }
      return next;
    },
    currentSetNumber() { return this.currentStep?.position ?? 0; },
    canLogSet() {
      return this.intervalStartedAt === null && (this.currentExercise?.duration == null || this.durationMeasured) && this.validTreadmillLog && validRecordedRest(this.performed.analysis?.restBefore)
        && validPrescription({ ...this.performed, sets: 1, rest: 0 });
    },
    targetSets() { return plannedWorkoutSets(this.session).length; },
    canFinishWorkout() {
      return Boolean(this.session?.logs.length || this.session?.skipped.length || (this.session?.guided && this.session.feedback));
    },
    openSets() { return this.targetSets - this.session.logs.length - this.session.skipped.length; },
    intervalElapsed() { return this.intervalStartedAt === null ? 0 : Math.max(0, Math.floor((this.now - this.intervalStartedAt) / 1000)); },
    secondsLeft() { return Math.max(0, Math.ceil(((this.session?.restUntil || 0) - this.now) / 1000)); },
    timerLabel() {
      return Math.floor(this.secondsLeft / 60) + ':' + String(this.secondsLeft % 60).padStart(2, '0');
    },
    historyEntries() {
      return [...this.history].sort((a, b) => b.finishedAt - a.finishedAt);
    },
    historyProgram() {
      if (this.section !== 'history' || !this.planFromRoute) return null;
      const id = this.planFromRoute;
      const program = this.programs.find(entry => entry.id === id);
      if (program) return program;
      const entry = entriesForProgram(this.historyEntries, id)[0];
      const goal = this.performanceGoals.find(reference => reference.programId === id);
      return entry || goal ? {
        id, name: entry?.programName || goal?.programName || entry?.blockName || 'Früherer Trainingsplan',
        objective: entry?.programObjective ?? goal?.programObjective, archived: true, units: []
      } : null;
    },
    historyWeekProgram() { return this.historyProgram ? (this.historyProgram.archived ? null : this.historyProgram) : this.activeProgram; },
    historyProgramEntries() { return entriesForProgram(this.historyEntries, this.historyProgram?.id); },
    planReview() {
      if (!this.historyProgram || this.historyProgram.archived) return null;
      return planReviewStep({ plan: this.historyProgram, entries: this.historyProgramEntries,
        goals: this.historyProgramGoals, schedule: this.weekSchedule, now: this.now });
    },
    latestPlanResult() {
      const entry = this.historyProgramEntries[0];
      if (!entry || !this.historyProgram) return null;
      const slots = plannedWorkoutSets({ items: entry.plannedItems ?? entry.items });
      const recorded = new Set(entry.logs.map(log => log.slot));
      return { entry, scheduled: slots.length, recorded: slots.filter(slot => recorded.has(slot.id)).length };
    },
    historyProgramSets() { return this.historyProgramEntries.reduce((total, entry) => total + entry.logs.length, 0); },
    savedPerformanceGoalIds() {
      return (JSON.parse(this.savedDocument || '{}').performanceGoals ?? []).map(goal => goal.id);
    },
    historyProgramGoals() { return this.performanceGoals.filter(goal => goal.programId === this.historyProgram?.id); },
    historyProgramMeasurements() { return this.historyProgramGoals.reduce((total, goal) => total + goal.records.length, 0); },
    historyBlockPrograms() {
      return this.historyProgram ? this.blockPrograms.filter(program => program.id === this.historyProgram.id) : this.blockPrograms;
    },
    visibleHistory() { return this.historyProgram ? this.historyProgramEntries : this.historyEntries; },
    filteredHistory() {
      return filterTrainingHistory(this.visibleHistory, { query: this.historyQuery, days: this.historyDays }, this.now);
    },
    pastWeeks() { return trainingWeeks(this.visibleHistory, this.now); },
    completedThisWeek() { return trainingWeek(this.visibleHistory, this.now); },
    weekSchedule() {
      const program = this.section === 'history' ? this.historyWeekProgram : this.activeProgram;
      if (!program) return [];
      const monday = new Date(this.now);
      monday.setHours(12, 0, 0, 0);
      monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
      const start = localTrainingDate(monday);
      return calendarOccurrences(program, this.historyEntries, start, blockWeekDate(start, 1),
        localTrainingDate(this.now), this.calendarVersions);
    },
    completedScheduledThisWeek() {
      const today = localTrainingDate(this.now);
      return this.weekSchedule.filter(occurrence => ['completed', 'replaced'].includes(occurrenceStatus(occurrence, today))).length;
    },
    weekNextTraining() {
      const remainingToday = this.todayUnits.filter(unit => !this.doneToday(unit));
      return remainingToday.length
        ? { date: new Date(this.now), units: remainingToday, today: true }
        : this.nextScheduledTraining;
    }
  },
  watch: {
    secondsLeft(remaining, previous) {
      if (!remaining && previous && document.activeElement === this.$refs.workoutPrimary) {
        this.focusWorkoutAction();
      }
    },
    plan: { deep: true, handler: 'queueSave' },
    programs: { deep: true, handler: 'queueSave' },
    activeProgramId: 'queueSave',
    activeProgram: { deep: true, handler: 'updateCalendarVersions' },
    calendarVersions: 'queueSave',
    weeklyGoal: 'queueSave',
    performanceGoals: 'queueSave',
    guidance: 'queueSave',
    session: { deep: true, handler: 'saveCurrentSession' },
    intervalStartedAt() {
      if (!this.authenticated && this.session) this.saveGuestWorkout();
    },
    history: { deep: true, handler: 'queueSave' },
    authenticated: 'reloadWorkspace',
    workspaceReady: 'focusFreeWorkoutLink',
    '$route.hash': 'focusFreeWorkoutLink',
    activeFilters() {
      if (this.section !== 'library') return;
      this.exerciseLimit = 24;
      const query = { ...this.$route.query };
      let changed = false;
      for (const [field, parameter] of Object.entries(libraryFilterParameters)) {
        const value = field === 'selectedGoals' ? this.selectedGoals.join(',') : this[field];
        if ((query[parameter] ?? '') === value) continue;
        changed = true;
        if (value) query[parameter] = value;
        else delete query[parameter];
      }
      if (changed) this.$router?.replace({ path: this.$route.path, query })?.catch(() => {});
    },
    currentTreadmill(active) {
      if (active && this.intervalStartedAt === null) this.resetPerformed();
    },
    '$route.query'(parameters) {
      if (this.section !== 'library') return;
      this.readLibraryFilters(parameters);
    },
    section(section) {
      if (this.authenticated && ['plans', 'history'].includes(section)) this.loadTrainingProfile();
      if (section !== 'library') this.lastLibraryAddition = null;
      if (section !== 'guide') this.guidanceIncrease = null;
      if (section === 'workout') this.guestResultDismissed = false;
      if (!this.authenticated && (
        (section === 'guide' && !this.publicGuideLoaded) ||
        (['overview', 'workout', 'library'].includes(section) && this.publicGuideLoaded)
      )) this.loadCatalog();
      if (!this.catalog.length && (section === 'overview' || section === 'workout' || section === 'library' || section === 'guide' || section === 'plans')) this.loadCatalog();
    }
  },
  created() {
    if (this.section === 'library') this.readLibraryFilters(this.$route.query);
    this.resetPerformed();
    this.clock = setInterval(() => { this.now = Date.now(); }, 1000);
    this.reloadWorkspace();
    window.addEventListener('beforeunload', this.warnBeforeUnload);
    window.addEventListener('focus', this.refreshTrainingProfile);
  },
  beforeUnmount() {
    window.removeEventListener('beforeunload', this.warnBeforeUnload);
    window.removeEventListener('focus', this.refreshTrainingProfile);
    clearInterval(this.clock);
    clearTimeout(this.saveTimer);
    this.persist(true);
  },
  methods: {
    measureText,
    exercisePosition,
    setupText,
    targetDuration,
    focusFreeWorkoutLink() {
      if (this.$route.hash !== '#freies-training' || this.section !== 'workout' || !this.workspaceReady) return;
      this.$nextTick(() => this.$refs.freeWorkout?.focus());
    },
    warnBeforeUnload(event) {
      if (!this.hasUnsavedChanges) return;
      event.preventDefault();
      event.returnValue = '';
    },
    async inspectConflict() {
      this.conflictLoading = true;
      this.conflictError = '';
      const generation = this.workspaceGeneration;
      try {
        const { data } = await TrainingWorkspace.load();
        if (generation === this.workspaceGeneration) this.conflictRemote = data;
      } catch {
        if (generation === this.workspaceGeneration) this.storageError = 'Der andere Stand konnte nicht geladen werden. Deine Änderungen sind noch in dieser Ansicht.';
      } finally {
        if (generation === this.workspaceGeneration) this.conflictLoading = false;
      }
    },
    conflictSummary(key, side) {
      const previousDocument = JSON.parse(this.savedDocument);
      const document = side === 'local' ? this.currentDocument() : this.conflictRemote.document;
      const describe = unit => unit.name + ': ' + (unit.items.map(item => item.name + ' · ' + item.sets + ' × ' + measureText(item)).join(', ') || 'noch keine Übungen');
      if (key === 'plan') return [...describePlanChanges(previousDocument.plan, document.plan), describe(document.plan)];
      if (key === 'guidance') return [document.guidance ? 'Ziel: ' + (guideGoalName(document.guidance) ?? '') + ' · ' + document.guidance.minutes + ' Minuten' : 'Noch keine Auswahl'];
      if (key === 'calendar') return (document.calendarVersions ?? []).map(version => version.from + ' · ' + (version.programName ?? 'Kein aktiver Wochenplan'));
      if (key === 'performance') return (document.performanceGoals ?? []).map(goal => goal.name + ' · ' + goal.records.length + ' Referenzmessungen');
      if (key === 'weeklyGoal') return [document.weeklyGoal ? document.weeklyGoal + ' Einheiten pro Woche' : 'Kein Wochenziel'];
      if (key === 'programs') {
        return document.programs.length ? document.programs.flatMap(program => [
          program.name + (program.id === document.activeProgramId ? ' · aktiv' : ''),
          ...(program.block ? [
            'Trainingsblock ab ' + program.block.start + ' · ' + program.block.weeks.length + ' Wochen',
            ...program.block.weeks.flatMap((week, index) => week.units.flatMap(unit =>
              describePlanChanges(previousDocument.programs.find(candidate => candidate.id === program.id)?.block?.weeks[index]?.units.find(candidate => candidate.id === unit.id), unit)
                .map(change => 'Woche ' + (index + 1) + ' · ' + change)))
          ] : []),
          ...program.units.flatMap(unit => [
            ...describePlanChanges(previousDocument.programs.find(candidate => candidate.id === program.id)?.units.find(candidate => candidate.id === unit.id), unit),
            describe(unit)
          ])
        ]) : ['Keine Trainingspläne'];
      }
      return [
        document.session ? document.session.name + ' · ' + document.session.logs.length + ' erfasste Sätze im laufenden Training' : 'Kein laufendes Training',
        ...document.history.slice(0, 5).map(entry => this.dateLabel(entry.finishedAt) + ': ' + entry.name + ' · ' + entry.logs.length + ' erfasste Sätze')
      ];
    },
    resolveConflict() {
      const remote = this.conflictRemote;
      const merged = mergeWorkspace(this.changedGroups, this.currentDocument(), remote.document, this.conflictDecisions);
      if (!merged) return;
      this.revision = remote.revision;
      this.savedDocument = JSON.stringify(remote.document);
      Object.assign(this, merged);
      this.resetPerformed();
      this.storageConflict = false;
      this.storageError = '';
      this.conflictRemote = null;
      this.conflictDecisions = {};
      this.persist();
    },
    readLibraryFilters(parameters) {
      for (const [field, parameter] of Object.entries(libraryFilterParameters)) {
        const value = parameters[parameter];
        if (field === 'selectedGoals') {
          const requested = (Array.isArray(value) ? value : [value])
            .filter(entry => typeof entry === 'string').flatMap(entry => entry.split(','));
          const goals = [...new Set(requested)].filter(goal => this.libraryGoals.some(choice => choice.value === goal));
          if (goals.join(',') !== this.selectedGoals.join(',')) this.selectedGoals = goals;
        } else {
          this[field] = typeof value === 'string' ? value : '';
        }
      }
    },
    restoreLibraryPosition() {
      if (this.section !== 'library' || libraryReturn?.path !== this.$route.fullPath) return;
      const { position, limit, exercise } = libraryReturn;
      libraryReturn = null;
      this.exerciseLimit = limit;
      this.$nextTick(() => {
        const card = [...this.$el.querySelectorAll('.tm-exercise')].find(element => element.dataset.exerciseId === exercise);
        const details = card?.querySelector('.exercise-loads');
        if (details) details.open = true;
        window.scrollTo(0, position);
        details?.querySelector('a')?.focus({ preventScroll: true });
      });
    },
    updateCalendarVersions() {
      if (!this.workspaceReady || !this.authenticated || this.storageConflict) return;
      this.calendarVersions = recordRecurringCalendar(this.calendarVersions, this.activeProgram, localTrainingDate(this.now));
    },
    localTrainingDate,
    refreshTrainingProfile() {
      if (this.authenticated && ['plans', 'history'].includes(this.section) && !this.profileLoading) this.loadTrainingProfile();
    },
    async loadTrainingProfile() {
      if (!this.workspaceAccountId) return;
      const request = ++this.profileRequest;
      this.profileLoading = true;
      this.profileError = false;
      try {
        const { data } = await TrainingProfile.load();
        if (request === this.profileRequest) this.trainingProfile = data;
      } catch {
        if (request === this.profileRequest) this.profileError = true;
      } finally {
        if (request === this.profileRequest) this.profileLoading = false;
      }
    },
    currentDocument() {
      return Object.fromEntries(Object.keys(initialWorkspace()).filter(key => key !== 'guidance' || this.guidance !== null).map(key => [key, this[key]]));
    },
    queueSave() {
      if (!this.workspaceReady || this.storageConflict) return;
      clearTimeout(this.saveTimer);
      this.saveTimer = setTimeout(() => this.persist(), 300);
    },
    async reloadWorkspace() {
      const generation = ++this.workspaceGeneration;
      clearTimeout(this.saveTimer);
      this.workspaceReady = false;
      this.trainingProfile = null;
      this.workspaceAccountId = null;
      this.profileLoading = this.profileError = false;
      this.profileRequest++;
      this.catalogLoading = false;
      this.storageError = '';
      this.storageConflict = false;
      this.conflictRemote = null;
      this.conflictDecisions = {};
      this.workspaceLoading = this.authenticated;
      this.guestRestoring = false;
      this.guestWorkoutSnapshot = null;
      this.guestWorkoutStored = false;
      this.guestWorkoutSaveError = false;
      if (!this.authenticated) {
        Object.assign(this, initialWorkspace());
        this.catalog = [];
        this.publicGuideLoaded = false;
        this.publicGuideExercises = [];
        this.starterReplacements = {};
        this.previousDraft = null;
        this.workspaceAdmin = false;
        if (['overview', 'workout', 'library', 'guide'].includes(this.section)) {
          this.guestRestoring = true;
          try {
            await Promise.all([this.restoreGuestWorkout(generation), this.loadCatalog()]);
          } finally {
            if (generation === this.workspaceGeneration) this.guestRestoring = false;
          }
        }
        return;
      }
      try {
        if (this.pendingSave) await this.pendingSave.catch(() => {});
        const { data } = await TrainingWorkspace.load();
        if (generation !== this.workspaceGeneration) return;
        this.revision = data.revision;
        this.workspaceAdmin = Boolean(data.account?.admin);
        this.workspaceAccountId = data.account?.id ?? null;
        Object.assign(this, initialWorkspace(), data.document);
        this.savedDocument = JSON.stringify(this.currentDocument());
        this.resetPerformed();
        this.workspaceReady = true;
        if (['plans', 'history'].includes(this.section)) this.loadTrainingProfile();
        if (this.guidedProgram && this.guidedProgram.objective === undefined) {
          this.guidedProgram.objective = guideGoalName(this.guidance);
          this.queueSave();
        }
        this.updateCalendarVersions();
        this.workspaceLoading = false;
        if (this.section === 'library') {
          try {
            const draft = JSON.parse(sessionStorage.getItem('training-custom-guide'));
            if (draft?.goal === 'custom' && draft.focus === 'self') {
              this.guidance = draft;
              sessionStorage.removeItem('training-custom-guide');
            }
          } catch { /* Optional recovery across sign-in. */ }
        }
        if (this.section === 'history' && this.$route.query.beispiel === 'uebernehmen') this.importDemoResult();
        await this.loadCatalog();
      } catch (error) {
        if (generation !== this.workspaceGeneration) return;
        const status = error.response?.status;
        this.storageError = status === 401
          ? 'Deine Anmeldung ist abgelaufen. Melde dich erneut an, um deine Trainingsdaten zu laden.'
          : status === 403
            ? 'Dein Konto hat keinen Zugriff auf die Trainingsdaten.'
            : !error.response
              ? 'Der Server für deine Trainingsdaten ist nicht erreichbar. Prüfe die Verbindung und versuche es erneut.'
              : 'Der Server konnte deine Trainingsdaten nicht laden (HTTP ' + status + ').';
      } finally {
        if (generation === this.workspaceGeneration) this.workspaceLoading = false;
      }
    },
    async persist(drain = false) {
      if (!this.workspaceReady || !this.authenticated || this.storageConflict) return;
      if (this.pendingSave) {
        if (drain) await this.pendingSave.catch(() => {});
        else return;
      }
      if (!this.workspaceReady || !this.authenticated || this.storageConflict) return;
      clearTimeout(this.saveTimer);
      const snapshot = JSON.stringify(this.currentDocument());
      if (snapshot === this.savedDocument) return;
      const generation = this.workspaceGeneration;
      let saved = false;
      this.saving = true;
      this.pendingSave = TrainingWorkspace.save(this.revision, JSON.parse(snapshot));
      try {
        const { data } = await this.pendingSave;
        if (generation !== this.workspaceGeneration) return;
        this.savedDocument = snapshot;
        this.revision = data.revision;
        this.storageError = '';
        if (this.section === 'history' && this.$route.query.beispiel === 'uebernehmen'
          && this.demoImportStartedAt && JSON.parse(snapshot).history.some(entry => entry.startedAt === this.demoImportStartedAt)) {
          this.demoImportStartedAt = null;
          TrainingWorkspace.deleteDemo().catch(() => {});
          this.demoSaveMessage = 'Dein Beispieltraining wurde im Verlauf gespeichert.';
          this.$router.replace('/verlauf');
        }
        saved = true;
      } catch (error) {
        if (generation !== this.workspaceGeneration) return;
        this.storageConflict = error.response?.status === 409;
        this.conflictRemote = null;
        this.conflictDecisions = {};
        this.storageError = this.storageConflict
          ? 'Der Trainingsstand wurde auf einem anderen Gerät geändert. Deine offenen Änderungen wurden nicht gespeichert.'
          : error.response?.data?.message || 'Deine Änderungen konnten nicht gespeichert werden.';
      } finally {
        this.pendingSave = null;
        this.saving = false;
        if (generation === this.workspaceGeneration && saved && JSON.stringify(this.currentDocument()) !== this.savedDocument) {
          this.persist();
        }
      }
    },
    async loadCatalog() {
      if (this.catalogLoading || (!this.authenticated && !['overview', 'workout', 'library', 'guide'].includes(this.section))) return;
      const generation = this.workspaceGeneration;
      this.catalogLoading = true;
      this.catalogError = false;
      const guide = !this.authenticated && this.section === 'guide';
      try {
        const { data } = await (this.authenticated ? TrainingWorkspace.catalog() : guide ? TrainingWorkspace.guidance() : TrainingWorkspace.starters());
        if (generation === this.workspaceGeneration && !this.authenticated) this.publicGuideLoaded = guide;
        if (generation !== this.workspaceGeneration) return;
        this.catalog = data.map(exercise => {
          const media = { ...exercise, id: exercise.id.slice('catalog-'.length) };
          return { ...exercise, picture: exercisePreview(media), steps: exerciseSteps(media) };
        });
        if (guide) this.publicGuideExercises = this.catalog;
        if (this.section === 'guide' && this.authenticated && this.workspaceReady) this.restoreGuideAnswers();
        this.restoreLibraryPosition();
      } catch {
        if (generation === this.workspaceGeneration) this.catalogError = true;
      } finally {
        if (generation === this.workspaceGeneration) {
          this.catalogLoading = false;
          if (!this.authenticated && ['overview', 'workout', 'library', 'guide'].includes(this.section) && guide !== (this.section === 'guide')) {
            this.loadCatalog();
          }
        }
      }
    },
    importPlan() {
      if (!this.selectedImport) return;
      this.previousDraft = JSON.parse(JSON.stringify(this.plan));
      this.plan = { name: this.selectedImport.name, items: JSON.parse(JSON.stringify(this.selectedImport.items)) };
      this.selectedSavedPlan = '';
    },
    undoImport() {
      if (!this.previousDraft) return;
      this.plan = this.previousDraft;
      this.previousDraft = null;
    },
    resetFilters() {
      this.query = this.area = this.equipment = this.style = '';
      this.selectedGoals = [];
    },
    toggleLibraryGoal(goal) {
      this.selectedGoals = this.selectedGoals.includes(goal)
        ? this.selectedGoals.filter(selected => selected !== goal)
        : [...this.selectedGoals, goal];
    },
    removeFilter(key) {
      if (key.startsWith('goal:')) {
        this.selectedGoals = this.selectedGoals.filter(goal => 'goal:' + goal !== key);
      } else {
        this[key] = '';
      }
    },
    changeExerciseTarget(id) {
      this.libraryAllExercises = false;
      const query = { ...this.$route.query };
      if (id) query.unit = id;
      else delete query.unit;
      this.$router.replace({ path: this.$route.path, query });
    },
    openHistoryNext() {
      if (this.historyNext.record) this.focusTrainingRecord(this.historyNext.record);
      else this.$refs.historyPerformance.openFromHistory();
    },
    openLatestPlanResult() {
      this.focusTrainingRecord(this.latestPlanResult.entry);
    },
    focusTrainingRecord(entry) {
      const id = 'training-record-' + entry.startedAt;
      this.historyQuery = '';
      this.historyDays = 0;
      this.$nextTick(() => document.getElementById(id)?.focus());
    },
    planPurpose(program) {
      return (program && this.planGoalLabels[program.prescriptionGoal]) || program?.objective;
    },
    targetItems() {
      return this.planTargets.find(target => target.id === this.exerciseTarget)?.unit.items ?? this.plan.items;
    },
    inTarget(id) {
      return this.targetItems().some(item => item.id === id);
    },
    addToTarget(exercise) {
      if (this.inTarget(exercise.id)) return;
      const target = this.planTargets.find(entry => entry.id === this.exerciseTarget);
      this.targetItems().push(planItem(exercise, target?.prescriptionGoal ?? undefined));
      this.lastLibraryAddition = { name: exercise.name, target };
    },
    inPlan(id) { return this.plan.items.some(item => item.id === id); },
    addExercise(exercise) {
      if (!this.inPlan(exercise.id)) this.plan.items.push(planItem(exercise));
    },
    starterAlternative(exercise) {
      return exercise.easierVariant && this.exercises.find(candidate => candidate.name === exercise.easierVariant);
    },
    toggleStarterExercise(exercise) {
      this.starterReplacements[exercise.id] = this.starterReplacements[exercise.id] ? null : this.starterAlternative(exercise);
    },
    previewGuidance(answers) {
      this.guidanceIncrease = null;
      const programId = this.guidance && matchesGuideResult({ guided: true, guidanceGoal: this.guidance?.goal, guidanceObjective: this.guidance?.objective, guidanceFocus: this.guidance?.focus }, answers) ? this.guidance.programId : null;
      if (this.authenticated) this.guidance = { ...answers, ...(programId ? { programId } : {}) };
      else {
        this.guestGuidance = answers;
        if (answers.goal === 'custom') {
          try { sessionStorage.setItem('training-custom-guide', JSON.stringify(answers)); } catch { /* Optional recovery across sign-in. */ }
        }
      }
      if (answers.goal === 'custom' && answers.focus === 'self') {
        this.$router.push('/uebungen');
      }
    },
    chooseGuidedExercise(source, target) {
      const current = this.guidance || this.guestGuidance;
      if (!current) return;
      const choices = { ...current.choices };
      if (target) choices[source] = target;
      else delete choices[source];
      this.previewGuidance({ ...current, choices });
    },
    restoreGuideAnswers() {
      const { ziel, minuten, erfahrung, geraet, ort, wechsel } = this.$route.query;
      const minutes = Number(minuten);
      if (!beginnerGoals.some(goal => goal.id === ziel) || ![5, 10, 15, 20, 30, 45, 60].includes(minutes)) return;
      let custom = null;
      if (ziel === 'custom') {
        try {
          custom = JSON.parse(sessionStorage.getItem('training-custom-guide'));
          sessionStorage.removeItem('training-custom-guide');
        } catch { /* Entry is unavailable or invalid. */ }
        if (!custom?.objective || !custom?.focus) return;
      }
      this.previewGuidance({
        goal: ziel, ...(custom ? { objective: custom.objective, focus: custom.focus } : {}), minutes, experience: erfahrung === 'returning' ? 'returning' : 'first',
        equipment: [].concat(geraet ?? []).filter(device => this.guideDevices.includes(device)),
        ...(['home', 'outdoors', 'gym'].includes(ort) ? { place: ort } : {}),
        ...(wechsel ? { choices: Object.fromEntries([].concat(wechsel).slice(0, 20)
          .filter(choice => /^catalog-\d+:(?:catalog-\d+|skip)$/.test(choice)).map(choice => choice.split(':'))) } : {})
      });
      if (custom?.focus === 'self') return;
      const query = { ...this.$route.query };
      for (const key of ['ziel', 'minuten', 'erfahrung', 'geraet', 'ort', 'wechsel']) delete query[key];
      this.$router.replace({ path: this.$route.path, query });
    },
    scheduleGuidance(unit, days, createAnother = false) {
      if (!this.workspaceReady || !this.guidance || !this.canStart(unit) || !days.length) return;
      if (this.guidedProgram && !createAnother) {
        this.guidedProgram.units[0].days = [...days];
        this.$router.push({ path: '/trainingsplaene', query: { plan: this.guidedProgram.id } });
        return;
      }
      let name = unit.name;
      for (let suffix = 2; this.programs.some(program => program.name === name); suffix++) name = unit.name + ' (' + suffix + ')';
      const goal = guideFocus(this.guidance);
      const program = {
        ...newProgram(name, 'standard', unit.items), objective: guideGoalName(this.guidance),
        ...(this.exercises.some(exercise => exercise.prescriptions?.[goal]) ? { prescriptionGoal: goal } : {})
      };
      program.units[0].days = [...days];
      this.createProgram(program);
      if (!createAnother) this.guidance = { ...this.guidance, programId: program.id };
      if (!this.activeProgramId) this.activateProgram(program.id);
      this.$router.push({ path: '/trainingsplaene', query: { plan: program.id } });
    },
    applyGuidedProposal(unit) {
      if (!this.workspaceReady || !this.guidedProgram || !this.canStart(unit)) return;
      this.guidedProgram.units[0].items = unit.items.map(item => ({ ...item }));
      this.$router.push({ path: '/trainingsplaene', query: { plan: this.guidedProgram.id } });
    },
    startGuidedWorkout(unit) {
      if (this.session) {
        this.$router.push('/training');
        return;
      }
      const settings = this.guidance || this.guestGuidance;
      if (!settings) return;
      const source = { guided: true, guidanceGoal: settings.goal, ...(settings.goal === 'custom' ? { guidanceObjective: settings.objective, guidanceFocus: settings.focus } : {}), feedback: null, feedbackExercise: null };
      if (!this.authenticated) source.guestGuidance = settings;
      if (this.guidedProgram) Object.assign(source, {
        programId: this.guidedProgram.id, programName: this.guidedProgram.name, programObjective: this.guidedProgram.objective
      });
      if (this.startWorkout(unit, source, !this.authenticated)) {
        this.$router.push('/training', () => {
          requestAnimationFrame(() => {
            if (this.section === 'workout') this.$refs.currentWorkoutHeading?.focus();
          });
        });
      }
    },
    loadStarter() { this.starterUnit.items.forEach(this.addExercise); },
    replacePlannedExercise(unit, { from, to }) {
      if (unit.items.some(item => item.id === to.id)) return;
      const index = unit.items.findIndex(item => item.id === from);
      if (index >= 0) unit.items.splice(index, 1, planItem(to));
    },
    reducePlannedExercise(unit, id) {
      const exercise = unit.items.find(item => item.id === id);
      if (exercise?.sets > 1) exercise.sets--;
    },
    move(index, offset) {
      if (!this.plan.items[index] || !this.plan.items[index + offset]) return;
      const [exercise] = this.plan.items.splice(index, 1);
      this.plan.items.splice(index + offset, 0, exercise);
    },
    saveDraftAsPlan() {
      if (!this.canStart(this.plan)) return;
      const program = newProgram(this.plan.name, 'standard', JSON.parse(JSON.stringify(this.plan.items)));
      if (this.guidance?.goal === 'custom' && this.guidance.focus === 'self' && !this.guidance.programId) {
        program.objective = this.guidance.objective;
        this.guidance = { ...this.guidance, programId: program.id };
      }
      this.createProgram(program);
      this.$router.push({ path: '/trainingsplaene', query: { plan: program.id } });
    },
    selectPlanPanel(panel) {
      if (this.$route.query.ansicht === panel) return;
      this.$router.replace({ query: { ...this.$route.query, ansicht: panel } });
    },
    selectPlanInRoute(plan, unit = null) {
      const query = { ...this.$route.query };
      if (plan === query.plan && (unit ?? undefined) === query.einheit) return;
      if (plan !== query.plan) {
        delete query.woche;
        delete query.ansicht;
      }
      if (plan) query.plan = plan;
      else delete query.plan;
      if (unit) {
        query.einheit = unit;
        query.ansicht = 'week';
      }
      else delete query.einheit;
      this.$router.replace({ query });
    },
    saveProgramGoal(goal) {
      const existing = this.performanceGoals.some(entry => entry.id === goal.id);
      this.performanceGoals = existing
        ? this.performanceGoals.map(entry => entry.id === goal.id ? goal : entry)
        : [...this.performanceGoals, goal];
    },
    createProgram(program) {
      this.programs.push(program);
    },
    activateProgram(id) {
      const program = this.programs.find(item => item.id === id);
      if (isProgramReady(program)) this.activeProgramId = id;
    },
    removeProgram(id) {
      this.programs = this.programs.filter(program => program.id !== id);
      if (this.activeProgramId === id) this.activeProgramId = null;
      if (this.guidance?.programId === id) {
        const settings = { ...this.guidance };
        delete settings.programId;
        this.guidance = settings;
      }
    },
    exerciseCount(unit) {
      const count = unit.items.length;
      return count + (count === 1 ? ' Übung' : ' Übungen');
    },
    unitStatusToday(unit) {
      return this.unitStatusOn(unit, this.now);
    },
    unitStatusOn(unit, date) {
      const scheduledDate = localTrainingDate(date);
      const entries = this.history.filter(entry => entry.unitId === unit.id && (this.activeProgram?.block
        ? entry.programId === this.activeProgram.id && entry.blockStart === this.activeProgram.block.start && entry.scheduledFor === scheduledDate
        : !entry.scheduledFor && (!entry.programId || entry.programId === this.activeProgram?.id) && localTrainingDate(entry.finishedAt) === scheduledDate));
      if (entries.some(entry => !entry.incomplete)) return 'Abgeschlossen';
      return entries.length ? 'Teilweise absolviert' : '';
    },
    doneToday(unit) {
      return this.unitStatusToday(unit) === 'Abgeschlossen';
    },
    canStart(unit) {
      return Boolean(unit?.name && unit.items?.length && unit.items.every(validPrescription));
    },
    repeatLastWorkout() {
      const recent = this.visibleHistory[0];
      if (!recent) return;
      if (this.startWorkout({ name: recent.name, items: recent.items }, {
        programId: recent.programId, programName: recent.programName, programObjective: recent.programObjective
      })) this.$router.push('/training');
    },
    startPlannedWorkout(program, unit, date = localTrainingDate(this.now)) {
      if (program.block) {
        const planned = scheduledUnits(program, new Date(date + 'T12:00:00')).find(candidate => candidate.id === unit.id);
        if (!planned || date > localTrainingDate(this.now)) return;
        unit = planned;
      }
      const guidance = this.guidance?.programId === program.id
        ? { guided: true, guidanceGoal: this.guidance.goal,
          ...(this.guidance.goal === 'custom' ? { guidanceObjective: this.guidance.objective, guidanceFocus: this.guidance.focus } : {}),
          feedback: null, feedbackExercise: null }
        : {};
      const block = program.block ? { blockStart: program.block.start, blockName: program.name, scheduledFor: date } : {};
      if (!this.startWorkout(unit, { programId: program.id, programName: program.name, programObjective: this.planPurpose(program), unitId: unit.id, plannedItems: plannedBlockItems(unit.items), ...guidance, ...block })) return;
      if (this.section !== 'workout') this.$router.push('/training');
    },
    startDemo() {
      if (this.authenticated || this.session || !this.canStart(this.starterUnit)) return;
      this.session = { ...JSON.parse(JSON.stringify(this.starterUnit)), startedAt: Date.now(), logs: [], skipped: [], restUntil: null };
      this.resetPerformed();
    },
    returnFromGuestWorkout() {
      if (this.demoResult?.guidanceGoal) this.$router.push('/einstieg');
      else this.guestResultDismissed = true;
    },
    saveCurrentSession() {
      if (this.authenticated) this.queueSave();
      else if (this.session || !this.demoSaving) this.saveGuestWorkout();
    },
    saveGuestWorkout() {
      const session = this.session;
      const snapshot = session ? JSON.stringify({
        ...session, ...(this.intervalStartedAt === null ? {} : { guestIntervalStartedAt: this.intervalStartedAt })
      }) : null;
      if (snapshot === this.guestWorkoutSnapshot && !this.guestWorkoutSaveError) return;
      this.guestWorkoutSnapshot = snapshot;
      this.guestWorkoutStored = false;
      this.guestWorkoutSaveError = false;
      this.guestWorkoutPending = Promise.resolve(this.guestWorkoutPending).then(async () => {
        if (snapshot) await TrainingWorkspace.saveDemo(JSON.parse(snapshot), true);
        else await TrainingWorkspace.deleteDemo(true);
        if (this.guestWorkoutSnapshot === snapshot) this.guestWorkoutStored = Boolean(snapshot);
      }).catch(() => {
        if (this.guestWorkoutSnapshot === snapshot) this.guestWorkoutSaveError = true;
      });
    },
    async restoreGuestWorkout(generation) {
      const response = await TrainingWorkspace.loadDemo(true).catch(() => null);
      if (generation !== this.workspaceGeneration) return;
      const { result: active, completed } = response?.data ?? {};
      const result = active ?? completed;
      if (!result) return;
      if (result.guestGuidance) this.guestGuidance = result.guestGuidance;
      this.demoResult = completed ?? null;
      this.demoSaved = Boolean(completed);
      if (active) {
        this.guestWorkoutSnapshot = JSON.stringify(active);
        this.guestWorkoutStored = true;
        const { guestIntervalStartedAt, ...session } = active;
        this.session = session;
        this.resetPerformed();
        if (guestIntervalStartedAt != null) this.intervalStartedAt = guestIntervalStartedAt;
      }
    },
    async saveDemoResult() {
      if (!this.demoResult || this.demoSaving) return;
      this.demoSaving = true;
      try {
        await this.guestWorkoutPending;
        await TrainingWorkspace.saveDemo(this.demoResult);
        this.guestWorkoutSnapshot = null;
        this.guestWorkoutStored = false;
        this.demoSaved = true;
      } catch {
        this.demoSaved = false;
      } finally {
        this.demoSaving = false;
      }
    },
    async importDemoResult() {
      let result;
      try {
        ({ data: { result } } = await TrainingWorkspace.loadDemo());
      } catch {
        this.demoSaveMessage = 'Das Beispieltraining konnte nicht geladen werden.';
        return;
      }
      if (!result) {
        this.demoSaveMessage = 'Es ist kein Beispieltraining zum Übernehmen verfügbar.';
        return;
      }
      const { guestGuidance, ...entry } = result;
      this.demoImportStartedAt = entry.startedAt;
      if (!this.history.some(existing => existing.startedAt === entry.startedAt)) {
        if (guestGuidance) this.previewGuidance(guestGuidance);
        this.history.unshift(entry);
      } else {
        this.demoImportStartedAt = null;
        TrainingWorkspace.deleteDemo().catch(() => {});
        this.demoSaveMessage = 'Dein Beispieltraining wurde im Verlauf gespeichert.';
        this.$router.replace('/verlauf');
        return;
      }
      await this.$nextTick();
      await this.persist(true);
    },
    startWorkout(unit = this.plan, source = {}, guest = false) {
      if ((!this.workspaceReady && !guest) || this.session || !this.canStart(unit)) return false;
      const snapshot = { ...unit, items: unit.items.map(item => ({
        ...item, deviceSettings: this.muscleProfiles[item.id]?.deviceSettings ?? item.deviceSettings ?? []
      })) };
      this.session = { ...JSON.parse(JSON.stringify(snapshot)), ...source, startedAt: Date.now(), logs: [], skipped: [], restUntil: null };
      this.resetPerformed();
      return true;
    },
    setWorkoutFeedback(kind) {
      this.session.guided = true;
      this.session.feedback = kind;
      this.session.feedbackExercise = this.currentExercise.id;
      this.workoutHelp = true;
      if (kind === 'unsure') this.$refs.workoutInstructions?.showModal();
    },
    adjustPerformed() {
      const fields = this.$refs.performedDetails;
      if (!fields) return;
      fields.open = true;
      fields.querySelector('input, select')?.focus();
    },
    replaceCurrentExercise() {
      if (!this.currentEasier) return;
      const item = planItem(this.currentEasier, this.programs.find(program => program.id === this.session.programId)?.prescriptionGoal ?? undefined);
      item.sets = this.currentExercise.sets;
      if (item.reps != null && this.currentExercise.reps != null) item.reps = Math.min(item.reps, this.currentExercise.reps);
      this.session.items.splice(this.currentStep.exerciseIndex, 1, item);
      this.session.feedbackExercise = item.id;
      this.resetPerformed();
    },
    resetPerformed() {
      this.workoutHelp = false;
      this.intervalStartedAt = null;
      this.intervalCapturedAt = null;
      this.performed = defaultsForSet(this.session, this.currentStep);
      if (this.currentTreadmill) this.performed.duration = '';
      this.durationMeasured = false;
      this.performed.deviceMeasurements = {};
      this.treadmillPhases = [{ at: 0, speed: null, incline: null }];
    },
    focusWorkoutAction() {
      this.$nextTick(() => {
        const action = this.$refs.workoutPrimary ?? this.$refs.finishWorkoutButton;
        (action && !action.disabled ? action : this.$refs.currentWorkoutHeading)?.focus();
      });
    },
    endWorkoutPause() {
      this.session.restUntil = this.now;
    },
    startInterval() {
      this.now = Date.now();
      this.intervalStartedAt = this.now;
      const previous = this.previousTimedInterval;
      if (previous?.session === this.session && this.currentSetNumber > 1
        && previous.slot === this.session.logs.at(-1)?.slot
        && previous.slot.split(':')[0] === this.currentStep.id.split(':')[0]
        && this.performed.analysis?.restBefore == null) {
        const seconds = Math.round((this.now - previous.endedAt) / 1000);
        if (seconds >= 0 && seconds <= 86400) this.performed.analysis = { ...this.performed.analysis, restBefore: seconds };
      }
      this.focusWorkoutAction();
    },
    enterWorkoutDuration(event) {
      this.performed.duration = event.target.valueAsNumber || '';
      this.durationMeasured = this.performed.duration !== '';
    },
    captureInterval() {
      this.now = Date.now();
      this.performed.duration = Math.max(1, Math.min(86400, this.intervalElapsed));
      this.intervalCapturedAt = this.now;
      this.durationMeasured = true;
      this.intervalStartedAt = null;
      this.focusWorkoutAction();
    },
    logSet() {
      const set = this.currentStep;
      if (!set || !this.canLogSet) return;
      this.previousTimedInterval = this.intervalCapturedAt == null ? null : {
        session: this.session, slot: set.id, endedAt: this.intervalCapturedAt
      };
      this.session.logs.push({
        ...this.performed, name: set.exercise.name, slot: set.id,
        analysis: {
          ...this.performed.analysis,
          kind: this.currentMeasurementKind,
          group: this.performed.analysis?.group ?? this.currentComparisonGroup
        },
        ...(this.recordedTreadmillPhases.length ? { treadmillPhases: this.recordedTreadmillPhases.map(phase => ({ ...phase })) } : {})
      });
      this.now = Date.now();
      this.session.restUntil = this.currentStep && set.exercise.rest ? this.now + set.exercise.rest * 1000 : null;
      this.confirmFinish = false;
      this.resetPerformed();
      this.focusWorkoutAction();
    },
    skipSet() {
      if (!this.currentStep) return;
      this.previousTimedInterval = null;
      this.session.skipped.push(this.currentStep.id);
      this.session.restUntil = null;
      this.confirmFinish = false;
      this.resetPerformed();
      this.focusWorkoutAction();
    },
    undoSkip() {
      if (!this.session.skipped.length) return;
      this.session.skipped.pop();
      this.confirmFinish = false;
      this.resetPerformed();
    },
    undoSet() {
      if (!this.session.logs.length) return;
      this.previousTimedInterval = null;
      const { reps, weight, effort, duration, distance, treadmillPhases, analysis, deviceMeasurements } = this.session.logs.pop();
      this.resetPerformed();
      if (treadmillPhases) this.treadmillPhases = treadmillPhases;
      if (duration != null) this.durationMeasured = true;
      this.performed = { reps, weight, effort, analysis, deviceMeasurements: deviceMeasurements ?? {}, ...(duration == null ? {} : { duration, distance: distance ?? null }) };
      this.intervalStartedAt = null;
      this.session.restUntil = null;
      this.confirmFinish = false;
    },
    loggedDeviceMeasurements(entry, set) {
      const exercise = entry.items[Number(set.slot?.split(':')[0])];
      return deviceMeasurementLabels(exercise?.deviceSettings ? exercise : this.muscleProfiles[exercise?.id], set.deviceMeasurements);
    },
    updateLoggedSet(entry, index, values) {
      if (!entry.logs[index] || !validTreadmillPhases(values.treadmillPhases ?? entry.logs[index].treadmillPhases ?? [], values.duration)) return;
      Object.assign(entry.logs[index], values);

    },
    unfinishedWorkoutText(count, status) {
      const timed = this.session.items.every(item => item.duration != null);
      const label = timed ? (count === 1 ? 'Durchgang' : 'Durchgänge') : (count === 1 ? 'Satz' : 'Sätze');
      const verb = status === 'offen' ? (count === 1 ? 'ist noch' : 'sind noch') : (count === 1 ? 'wurde' : 'wurden');
      return count + ' ' + label + ' ' + verb + ' ' + status + '.';
    },
    requestFinish() {
      if (!this.canFinishWorkout) return;
      const savesFeedbackOnly = this.session.guided && !this.session.logs.length && this.session.feedback;
      if (!savesFeedbackOnly && this.session.logs.length < this.targetSets) {
        this.confirmFinish = true;
        this.$nextTick(() => this.$refs.finishDialog?.showModal());
      } else {
        this.finishWorkout();
      }
    },
    discardWorkout() {
      this.session = null;
      this.intervalStartedAt = null;
      this.confirmFinish = false;
    },
    finishForDiscomfort() {
      this.$refs.workoutStopDialog.close();
      this.session.feedback = 'stopped';
      this.session.feedbackExercise = this.currentExercise?.id ?? null;
      this.intervalStartedAt = null;
      this.finishWorkout();
    },
    finishWorkout() {
      if (!this.canFinishWorkout && this.session?.feedback !== 'stopped') return;
      const result = { ...this.session, incomplete: this.session.feedback === 'stopped' || this.session.logs.length < this.targetSets, finishedAt: Date.now() };
      if (!this.authenticated) {
        this.demoResult = result;
        this.guestResultDismissed = false;
        this.demoSaved = false;
        this.discardWorkout();
        this.saveDemoResult();
        return;
      }
      this.history.unshift(result);
      this.discardWorkout();
      this.$router.push(result.programId ? { path: '/verlauf', query: { plan: result.programId } } : '/verlauf');
      this.$nextTick(() => this.persist());
    },
    feedbackSummary(value) {
      return {
        good: 'Bei deinem letzten begleiteten Training bist du gut zurechtgekommen.',
        hard: 'Dein letztes begleitetes Training war zu anstrengend.',
        unsure: 'Bei deinem letzten begleiteten Training warst du bei der Ausführung unsicher.',
        stopped: 'Du hast dieses Training wegen Beschwerden beendet.'
      }[value];
    },
    beginnerMeasure,
    exercisePurpose,
    exerciseReplacements,
    repetitions,
    totalMeasure(logs, key) { return logs.reduce((sum, set) => sum + (set[key] ?? 0), 0); },
    shortDate(value) { return new Date(value).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }); },
    volume(logs) { return logs.reduce((sum, set) => sum + set.reps * set.weight, 0); },
    formatNumber(value) { return value.toLocaleString('de-DE', { maximumFractionDigits: 2 }); },
    dateLabel(value) {
      return new Date(value).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    }
  }
};
</script>
