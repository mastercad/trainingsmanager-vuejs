<template>
  <section
    class="tm-card tm-performance"
    aria-labelledby="performance-title"
  >
    <h2
      id="performance-title"
      ref="heading"
      tabindex="-1"
    >
      Trainingsziele und Leistung
    </h2>
    <p v-if="plan">
      <strong>{{ plan.name }}</strong><template v-if="plan.objective">
        · {{ plan.objective }}
      </template>
    </p>
    <p v-if="!visibleGoals.length && (plan || history.length)">
      Wähle eine Testvorlage und halte deine erste Messung fest. Spätere Messungen unter denselben Bedingungen zeigen, wie sich dieser Wert entwickelt.
    </p>
    <p v-else-if="!visibleGoals.length">
      Sobald du deinen Einstieg geplant hast, kannst du hier einen ersten Vergleichswert für dein Ziel festhalten.
    </p>
    <details v-if="plan && !plan.archived && unassignedGoals.length">
      <summary>Vorhandenes Referenzziel diesem Plan zuordnen</summary>
      <form @submit.prevent="attachGoal">
        <label>Ungebundenes Referenzziel
          <select
            v-model="attachChoice"
            required
          >
            <option value="">Ziel auswählen</option>
            <option
              v-for="entry in unassignedGoals"
              :key="entry.id"
              :value="entry.id"
            >{{ entry.name }}</option>
          </select>
        </label>
        <p>Frühere Messwerte bleiben erhalten. Zum Trainingsreiz zählen danach die Einheiten dieses Plans.</p>
        <button
          type="submit"
          class="tm-button"
          :disabled="!attachChoice"
        >
          Mit diesem Plan verbinden
        </button>
      </form>
    </details>
    <details
      v-if="!plan?.archived"
      ref="referenceSetup"
    >
      <summary>Referenzziel anlegen</summary>
      <p>Beginne mit einer Vorlage, wenn du noch keinen eigenen Test hast. Du siehst danach, was du messen und beim nächsten Mal gleich lassen solltest.</p>
      <div class="tm-reference-shortcuts">
        <label>Geführte Testvorlage
          <select
            ref="templateSelect"
            v-model="templateChoice"
          >
            <option value="">Vorlage auswählen</option>
            <option
              v-for="template in templates"
              :key="template.id"
              :value="template.id"
            >{{ template.name }}</option>
          </select>
        </label>
        <button
          type="button"
          class="tm-button"
          :disabled="!templateChoice"
          @click="applyTemplate"
        >
          Vorlage übernehmen
        </button>
        <template v-if="visibleGoals.length">
          <label>Dein bisheriges Protokoll verwenden
            <select v-model="reuseChoice">
              <option value="">Vorhandenes Ziel auswählen</option>
              <option
                v-for="entry in visibleGoals"
                :key="entry.id"
                :value="entry.id"
              >{{ entry.name }}</option>
            </select>
          </label>
          <button
            type="button"
            class="tm-button"
            :disabled="!reuseChoice"
            @click="reuseProtocol"
          >
            Protokoll übernehmen
          </button>
        </template>
      </div>
      <button
        v-if="!referenceSetup"
        type="button"
        class="tm-link"
        @click="referenceSetup = true; draft.exerciseIds = planExerciseIds()"
      >
        Eigenen Test beschreiben
      </button>
      <form
        v-if="referenceSetup"
        class="tm-reference-form"
        @submit.prevent="createGoal"
      >
        <label>Disziplin
          <select
            v-model="draft.discipline"
            @change="changeDiscipline"
          >
            <option
              v-for="(discipline, key) in disciplines"
              :key="key"
              :value="key"
            >{{ discipline.label }}</option>
          </select>
        </label>
        <label>Messgröße
          <select v-model="draft.metric">
            <option
              v-for="option in [...disciplines[draft.discipline].metrics, 'custom']"
              :key="option"
              :value="option"
            >{{ metrics[option].label }}</option>
          </select>
        </label>
        <label v-if="draft.metric === 'bodyWeight'">Was möchtest du beim Gewicht erreichen?
          <select
            :value="draft.weightDirection"
            @change="changeWeightDirection($event.target.value)"
          >
            <option :value="0">Gewicht beobachten</option>
            <option :value="-1">Gewicht reduzieren</option>
            <option :value="1">Gewicht zulegen</option>
          </select>
        </label>
        <template v-if="draft.metric === 'custom'">
          <label>Name der Messgröße<input
            v-model.trim="draft.customLabel"
            maxlength="60"
            required
          ></label>
          <label>Einheit der Messgröße<input
            v-model.trim="draft.customUnit"
            maxlength="20"
            required
          ></label>
          <label>Richtung des Ziels
            <select v-model.number="draft.customDirection">
              <option :value="1">Höhere Werte sind das Ziel</option>
              <option :value="-1">Niedrigere Werte sind das Ziel</option>
              <option :value="0">Nur beobachten</option>
            </select>
          </label>
        </template>
        <label v-if="draft.discipline === 'endurance'">Vergleich der Abschnitte über
          <select v-model="draft.enduranceMeasure">
            <option value="speed">Strecke und Zeit</option>
            <option value="power">Gemessene Leistung</option>
          </select>
        </label>

        <label class="tm-reference-wide">Ziel oder Testname<input
          v-model.trim="draft.name"
          maxlength="100"
          required
          placeholder="z. B. 10-km-Test"
        ></label>
        <label class="tm-reference-wide">Testvorgabe<textarea
          v-model.trim="draft.protocol"
          maxlength="240"
          required
          :placeholder="protocols[draft.discipline]"
        /></label>
        <label>Zielwert ({{ draft.metric === 'custom' ? draft.customUnit : metrics[draft.metric].unit }}, optional)<input
          v-model.number="draft.target"
          type="number"
          step="0.01"
        ></label>
        <label>Kleinste für dich relevante Änderung, optional ({{ draft.metric === 'custom' ? draft.customUnit : metrics[draft.metric].unit }})
          <input
            v-model.number="draft.tolerance"
            type="number"
            min="0.01"
            max="10000"
            step="0.01"
          >
        </label>
        <p class="tm-reference-wide tm-reference-hint">
          Wenn du es schon einschätzen kannst, gib an, ab wann eine Veränderung für dein Training wichtig wäre. Du kannst diese Angabe auch nach deinen ersten Messungen ergänzen.
        </p>
        <fieldset
          v-if="catalog.length"
          class="tm-reference-wide tm-reference-catalog"
        >
          <legend>Übungen zuordnen</legend>
          <label>Für das neue Ziel relevante Übungen
            <select
              v-model="draft.exerciseIds"
              size="4"
              multiple
              :required="draft.discipline === 'endurance'"
            >
              <option
                v-for="exercise in availableExercises"
                :key="exercise.id"
                :value="exercise.id"
              >{{ exercise.name }}</option>
            </select>
          </label>
          <p v-if="plan">
            Passende Übungen aus diesem Plan sind vorausgewählt. Prüfe, welche für deinen Test relevant sind. Der Trainingsreiz umfasst die erfassten Einheiten des Plans.
          </p>
          <p v-else>
            Die Auswertung berücksichtigt die hier zugeordneten Übungen.
          </p>
        </fieldset>
        <button
          type="submit"
          class="tm-button tm-primary tm-reference-save"
          :disabled="draft.discipline === 'endurance' && !draft.exerciseIds.length"
        >
          Referenzziel speichern
        </button>
      </form>
    </details>

    <template v-if="goal">
      <label>Referenzziel
        <select
          v-model="selected"
          @change="resetMeasurement"
        >
          <option
            v-for="entry in visibleGoals"
            :key="entry.id"
            :value="entry.id"
          >{{ entry.name }}</option>
        </select>
      </label>
      <p v-if="goal.programId">
        Zugehöriger Plan · {{ goalProgram?.name ?? goal.programName ?? 'Früherer Trainingsplan' }}
        <app-link
          v-if="!plan"
          class="tm-link"
          :to="{ path: '/verlauf', query: { plan: goal.programId } }"
        >
          Planbezogenen Verlauf öffnen
        </app-link>
      </p>
      <h3>{{ metric.label }}</h3>
      <p>{{ goal.protocol }}</p>
      <section aria-label="Letzter Leistungsnachweis">
        <h4>Was ist für dieses Ziel belegt?</h4>
        <p v-if="evidence.point">
          {{ number(evidence.point.value) }} {{ metric.unit }} am {{ dateLabel(evidence.point.date) }}
          · vor {{ evidence.ageDays }} {{ evidence.ageDays === 1 ? 'Tag' : 'Tagen' }}.
        </p>
        <p v-if="evidence.status === 'unmeasured'">
          Für die aktuelle Testvorgabe liegt kein Messwert vor.
        </p>
        <p v-else-if="evidence.status === 'interrupted'">
          Der letzte Test ist mit einem gesundheitlichen Hinweis erfasst. Er zählt hier als Rohwert.
        </p>
        <p v-else-if="evidence.status === 'incomplete'">
          Für einen belastbaren Nachweis fehlen {{ evidence.missing.join(', ') }}.
        </p>
        <p v-else-if="evidence.status === 'undated'">
          Der Messwert ist datiert. Du hast keinen Zeitraum für die Aktualität dieses Tests festgelegt.
        </p>
        <p v-else-if="evidence.status === 'expired'">
          Der Messwert liegt außerhalb deines Prüfzeitraums von {{ goal.validForDays }} Tagen.
        </p>
        <p v-else-if="evidence.targetReached != null">
          Persönliche Vorgabe {{ number(goal.target) }} {{ metric.unit }}
          · beim letzten Test {{ evidence.targetReached ? 'erreicht' : 'verfehlt' }}.
        </p>
        <p v-else>
          Der Messwert liegt in deinem Prüfzeitraum und belegt die Leistung bei dieser Testaufgabe.
        </p>
        <details>
          <summary>Prüfzeitraum bearbeiten</summary>
          <form @submit.prevent="updateGoal({ validForDays: optionalNumber(validForDays) })">
            <label>Wie lange soll ein Test für dich aktuell bleiben?
              <input
                v-model.number="validForDays"
                type="number"
                min="1"
                max="365"
                step="1"
              >
            </label>
            <p>Trage die Anzahl der Tage bis zur geplanten nächsten Überprüfung ein. Die Frist gilt für diese Testaufgabe.</p>
            <button
              type="submit"
              class="tm-button"
            >
              Prüfzeitraum speichern
            </button>
          </form>
        </details>
      </section>
      <details>
        <summary>Festlegen, welche Änderung für dich zählt</summary>
        <form @submit.prevent="updateGoal({ tolerance: optionalNumber(personalThreshold) })">
          <label>Kleinste Änderung in {{ metric.unit }}
            <input
              v-model.number="personalThreshold"
              type="number"
              min="0.01"
              max="10000"
              step="0.01"
            >
          </label>
          <p>Deine Messwerte bleiben sichtbar. Die Angabe hilft bei der Bewertung von Fortschritt oder Stillstand.</p>
          <button
            type="submit"
            class="tm-button"
          >
            Vergleichsgrenze speichern
          </button>
        </form>
      </details>
      <details :key="goal.id">
        <summary>Testprotokoll ändern und frühere Fassungen ansehen</summary>
        <form
          class="tm-fields"
          @submit.prevent="saveProtocol"
        >
          <label>Neue Testvorgabe
            <input
              v-model.trim="nextProtocol"
              maxlength="240"
              required
              :placeholder="goal.protocol"
            >
          </label>
          <button
            type="submit"
            class="tm-button"
            :disabled="!nextProtocol || nextProtocol === goal.protocol"
          >
            Neue Fassung speichern
          </button>
        </form>
        <ol>
          <li
            v-for="version in versions"
            :key="version.version"
          >
            Fassung {{ version.version }} · {{ version.text }}
            <template v-if="version.at">
              · {{ dateLabel(version.at) }}
            </template>
          </li>
        </ol>
      </details>
      <details v-if="analysis.points.length || history.length">
        <summary>Trainerbericht exportieren</summary>
        <p>Die CSV-Datei enthält Referenztests und Trainingssätze. Schlaf, Erholung, Beschwerden und freie Beobachtungen bleiben privat.</p>
        <button
          type="button"
          class="tm-button"
          @click="downloadReport"
        >
          Trainerbericht als CSV herunterladen
        </button>
      </details>
      <details v-if="catalog.length">
        <summary>Zuordnung der Übungen bearbeiten</summary>
        <label>Übungen für dieses Ziel
          <select
            :value="goal.exerciseIds ?? []"
            multiple
            @change="changeExercises"
          >
            <option
              v-for="exercise in exercisesFor(goal.discipline)"
              :key="exercise.id"
              :value="exercise.id"
            >{{ exercise.name }}</option>
          </select>
        </label>
        <p v-if="goal.discipline === 'endurance'">
          Mindestens eine Ausdauerübung muss zugeordnet bleiben.
        </p>
      </details>
      <div
        v-if="usesProfileWeight"
        class="tm-note"
      >
        <p>Der Verlauf nutzt deine Gewichtsmessungen aus dem Profil. Dort kannst du Werte nachtragen, korrigieren oder löschen.</p>
        <router-link
          class="tm-link"
          :to="{ path: '/profil', query: { bereich: 'koerpermasse' } }"
        >
          Körpergewicht im Profil erfassen
        </router-link>
      </div>
      <details
        v-if="goal.metric === 'bodyWeight'"
        class="tm-reference-shortcuts"
      >
        <summary>Quelle der Gewichtsmessungen</summary>
        <label>Messwerte verwenden aus
          <select
            :value="usesProfileWeight ? 'profile' : 'reference'"
            @change="updateGoal({ measurementSource: $event.target.value })"
          >
            <option value="profile">Körpermaße im Profil</option>
            <option value="reference">Separater Messreihe für dieses Ziel</option>
          </select>
        </label>
      </details>
      <details
        v-if="!usesProfileWeight"
        ref="measurement"
      >
        <summary>{{ editingId ? 'Referenzmessung korrigieren' : 'Referenzmessung erfassen' }}</summary>
        <form
          class="tm-fields"
          @submit.prevent="saveMeasurement"
        >
          <label>Datum<input
            v-model="date"
            type="date"
            :max="today"
            required
          ></label>
          <label
            v-for="field in (goal.metric === 'success' && sport.attemptLog.length ? [] : metric.fields)"
            :key="field"
          >
            {{ fieldLabel(field) }}
            <input
              v-model.number="values[field]"
              type="number"
              :min="field === 'customValue' ? -1000000 : 0"
              :max="fields[field][1]"
              :step="fields[field][2]"
              required
            >
          </label>
          <label>Variante (optional)<input
            v-model.trim="variant"
            maxlength="120"
            list="performance-variants"
          ></label>
          <datalist id="performance-variants">
            <option
              v-for="entry in variants"
              :key="entry"
              :value="entry"
            />
          </datalist>
          <label v-if="goal.discipline === 'skill' || goal.discipline === 'strength'">Seite
            <select v-model="side">
              <option value="">Beidseitig oder nicht relevant</option>
              <option value="left">Links</option>
              <option value="right">Rechts</option>
            </select>
          </label>
          <label>Vergleichsbedingungen (optional)<input
            v-model.trim="conditions"
            maxlength="160"
            list="performance-conditions"
          ></label>
          <datalist id="performance-conditions">
            <option
              v-for="entry in conditionOptions"
              :key="entry"
              :value="entry"
            />
          </datalist>
          <p>Testprotokoll Fassung {{ editingId ? editingVersion : currentVersion }}</p>
          <label>Gesundheitlicher Kontext (freiwillig)
            <select v-model="healthStatus">
              <option value="">Keine Angabe</option>
              <option
                v-for="entry in healthStatuses"
                :key="entry.value"
                :value="entry.value"
              >{{ entry.label }}</option>
            </select>
          </label>
          <label>Anstrengung (1–10, optional)<input
            v-model.number="effort"
            type="number"
            min="1"
            max="10"
          ></label>
          <label>Erholung (1 sehr gering, 5 sehr gut, optional)<input
            v-model.number="recovery"
            type="number"
            min="1"
            max="5"
          ></label>
          <label>Schlaf vor dem Test (Stunden, optional)
            <input
              v-model.number="sleep"
              type="number"
              min="0"
              max="24"
              step="0.01"
            >
          </label>
          <label>Trainingsblock (optional)
            <input
              v-model.trim="block"
              maxlength="100"
              placeholder="z. B. Grundlagenblock Oktober"
            >
          </label>
          <label>Beobachtung zur Technik, zum Abbruch oder zur Belastung (optional)
            <input
              v-model.trim="observation"
              maxlength="240"
            >
          </label>
          <sport-test-details
            :discipline="goal.discipline"
            :distance-based="distanceBased"
            :fields="metric.fields"
            :test="sport"
            @update="sport = $event"
          />
          <button
            type="submit"
            class="tm-button tm-primary"
            :disabled="measuredValue == null"
          >
            {{ editingId ? 'Korrektur speichern' : 'Messung speichern' }}
          </button>
          <button
            v-if="editingId"
            type="button"
            class="tm-link"
            @click="resetMeasurement"
          >
            Korrektur abbrechen
          </button>
          <p v-if="goal.metric === 'estimatedMax'">
            Die Epley-Schätzung verwendet Sätze mit zwei bis zehn gültigen Wiederholungen und null geschätzten Wiederholungen in Reserve.
            Eine gültige Einzelwiederholung erscheint mit ihrem tatsächlichen Gewicht.
            <a href="https://paulogentil.com/pdf/The%20Accuracy%20of%20Prediction%20Equations%20for%20Estimating%201-RM%20Performance%20in%20the%20Bench%20Press%2C%20Squat%2C%20and%20Deadlift.pdf">Studie zu 1RM-Schätzformeln</a>
          </p>
          <p v-if="measuredValue != null">
            Messwert {{ number(measuredValue) }} {{ metric.unit }}
          </p>
        </form>
      </details>

      <template v-if="analysis.points.length">
        <p role="status">
          <strong>{{ status }}</strong> · {{ analysis.count }} vergleichbare Messtage im aktuellen Abschnitt.
        </p>
        <p v-if="analysis.comparisonMissing?.length">
          Für eine Leistungsbewertung fehlen vergleichbare Angaben zu {{ analysis.comparisonMissing.join(', ') }}. Die Messwerte bleiben sichtbar.
        </p>
        <p v-if="analysis.delta != null">
          Veränderung {{ number(analysis.delta) }} {{ metric.unit }}.
          <template v-if="goal.tolerance != null">
            Vergleichsgrenze {{ number(analysis.tolerance) }} {{ metric.unit }}.
          </template>
          <template v-else>
            Für eine Bewertung dieser Änderung fehlt deine persönliche Vergleichsgrenze.
          </template>
        </p>
        <p v-if="goal.target != null">
          Zielwert {{ number(goal.target) }} {{ metric.unit }} · aktueller Abstand {{ number(Math.abs(goal.target - analysis.points.at(-1).value)) }} {{ metric.unit }}.
        </p>
        <svg
          v-if="chart.length > 1"
          class="tm-performance-chart"
          viewBox="0 0 640 160"
          aria-hidden="true"
        >
          <line
            v-if="goal.target != null"
            x1="20"
            :y1="chartY(goal.target)"
            x2="620"
            :y2="chartY(goal.target)"
            class="tm-performance-target"
          />
          <line
            v-for="edge in edges"
            :key="edge.to.id"
            :x1="edge.from.x"
            :y1="edge.from.y"
            :x2="edge.to.x"
            :y2="edge.to.y"
            class="tm-performance-line"
          />
          <circle
            v-for="point in chart"
            :key="point.id"
            :cx="point.x"
            :cy="point.y"
            r="4"
          />
        </svg>
        <p v-if="analysis.side?.count >= 3">
          Links-rechts-Vergleich · {{ analysis.side.count }} Tage mit Messungen beider Seiten.
          Median der letzten drei Differenzen (links minus rechts) {{ number(analysis.side.gap) }} {{ metric.unit }}.
          <template v-if="analysis.side.consistent">
            Alle drei Differenzen zeigen in dieselbe Richtung und erreichen mindestens {{ number(goal.tolerance) }} {{ metric.unit }}.
          </template>
        </p>
        <p v-else-if="analysis.side">
          Links-rechts-Vergleich · {{ analysis.side.count }} von mindestens drei Tagen mit Messungen beider Seiten unter denselben Bedingungen.
        </p>
        <details>
          <summary>Messwerte und Bedingungen</summary>
          <ol>
            <li
              v-for="point in analysis.points"
              :key="point.id"
            >
              {{ dateLabel(point.date) }} · {{ number(point.value) }} {{ metric.unit }}
              <template v-if="!usesProfileWeight">
                · Protokollfassung {{ point.protocolVersion ?? 1 }}
              </template>
              <button
                v-if="!usesProfileWeight"
                type="button"
                class="tm-link"
                @click="editMeasurement(point)"
              >
                Messung vom {{ dateLabel(point.date) }} korrigieren
              </button>
              <details v-if="point.revisions?.length">
                <summary>Änderungsverlauf ({{ point.revisions.length }})</summary>
                <ol>
                  <li
                    v-for="(change, index) in point.revisions"
                    :key="index"
                  >
                    Korrigiert am {{ dateLabel(change.at) }} · bisherige Messung vom {{ dateLabel(change.snapshot.date) }} · Fassung {{ change.snapshot.protocolVersion ?? 1 }}
                    <template v-if="previousResult(change) != null">
                      · {{ number(previousResult(change)) }} {{ metric.unit }}
                    </template>
                  </li>
                </ol>
              </details>
              <template v-if="point.block">
                · {{ point.block }}
              </template>
              <template v-if="point.variant">
                · {{ point.variant }}
              </template>
              <template v-if="point.side">
                · {{ point.side === 'left' ? 'Links' : 'Rechts' }}
              </template>
              <template v-if="point.values.workload">
                · {{ fieldLabel('workload') }} {{ number(point.values.workload) }}
              </template>
              <template v-if="['power', 'relativePower', 'heartRate'].includes(goal.metric)">
                · Testdauer {{ number(point.values.seconds) }} s
              </template>
              <template v-if="point.values.distance">
                · {{ number(point.values.distance) }} m
              </template>
              <template v-if="point.conditions">
                · {{ point.conditions }}
              </template>
              <template v-if="point.effort != null">
                · Anstrengung {{ point.effort }}/10
              </template>
              <template v-if="point.recovery != null">
                · Erholung {{ point.recovery }}/5
              </template>
              <template v-if="point.details?.phase">
                · Beobachtete Phase {{ point.details.phase }}
              </template>
              <template v-if="point.extras?.stage != null">
                · Progressionsstufe {{ point.extras.stage }}
              </template>
              <template v-if="point.extras?.valid != null && point.extras?.attempts != null">
                · {{ point.extras.valid }} von {{ point.extras.attempts }} gültigen Versuchen
              </template>
              <details v-if="point.sections?.length">
                <summary>Abschnittsvergleich</summary>
                <ol>
                  <li
                    v-for="(section, index) in sectionsFor(point).measured"
                    :key="index"
                  >
                    {{ section.kind === 'work' ? 'Belastung' : section.kind === 'recovery' ? 'Erholung' : 'Abschnitt ohne Zuordnung' }}
                    · {{ section.seconds }} s · {{ number(section.value) }} {{ distanceBased ? 'km/h' : 'W' }}
                    <template v-if="section.targetResult">
                      · {{ section.targetResult === 'met' ? 'Mittelwert im Zielbereich' : 'Mittelwert außerhalb des Zielbereichs' }}
                      <template v-if="section.targetMin != null">
                        ab {{ number(section.targetMin) }}
                      </template>
                      <template v-if="section.targetMax != null">
                        bis {{ number(section.targetMax) }}
                      </template>
                      {{ distanceBased ? 'km/h' : 'W' }}
                    </template>
                    <template v-if="section.timingDifference != null">
                      · Zeitvorgabe {{ section.targetSeconds }} s, Abweichung {{ number(section.timingDifference) }} s
                    </template>
                  </li>
                </ol>
                <p v-if="sectionsFor(point).fade != null">
                  Veränderung vom ersten zum letzten gleich langen Belastungsabschnitt {{ number(-sectionsFor(point).fade) }} %.
                  Spannweite {{ number(sectionsFor(point).min) }}–{{ number(sectionsFor(point).max) }} {{ distanceBased ? 'km/h' : 'W' }}.
                </p>
              </details>
              <template v-if="point.observation">
                · {{ point.observation }}
              </template>
            </li>
          </ol>
        </details>
        <details v-if="goal.discipline === 'skill' && progression.milestones.length">
          <summary>Erreichte Stufen deiner Variantenfolge</summary>
          <ol>
            <li
              v-for="point in progression.milestones"
              :key="point.id"
            >
              {{ dateLabel(point.date) }} · Stufe {{ point.extras.stage }} · {{ point.variant }} · {{ point.details.standard }}
            </li>
          </ol>
          <p>Die Stufenfolge stammt aus deiner Vorgabe. Eine Stufe erscheint hier mit einem gültig erfassten Versuch.</p>
        </details>
        <details v-if="progression.failures.length || progression.withoutPhase">
          <summary>Beobachtete Fehlversuche in den letzten fünf Referenzmessungen</summary>
          <ul>
            <li
              v-for="[phase, count] in progression.failures"
              :key="phase"
            >
              {{ phase }} · {{ count }} Fehlversuche
            </li>
            <li v-if="progression.withoutPhase">
              {{ progression.withoutPhase }} Fehlversuche ohne dokumentierte Phase
            </li>
          </ul>
        </details>
        <p v-if="analysis.forecast">
          <strong>Schätzung für {{ dateLabel(analysis.forecast.date) }}</strong>
          {{ number(analysis.forecast.value) }} {{ metric.unit }}.
          Historische Fehlerspanne {{ number(analysis.forecast.low) }} bis {{ number(analysis.forecast.high) }} {{ metric.unit }}.
          Grundlage sind {{ analysis.forecast.checks }} Rücktests im gleichen Vergleichsabschnitt. Die App prüft die letzten 60 Messtage mit jeweils bis zu 60 vorangegangenen Messwerten.
          Methode {{ analysis.forecast.method === 'trend' ? 'Trendfortschreibung' : 'letzten Messwert fortschreiben' }}.
        </p>
        <p v-else-if="analysis.forecastStale">
          Die Messreihe ist für eine aktuelle Prognose zu alt. Erfasse einen neuen vergleichbaren Referenzwert.
        </p>
        <p v-else>
          Für eine Prognose fehlen derzeit ausreichend vergleichbare Messungen oder ausreichend stabile Rücktests.
        </p>
        <details v-if="analysis.forecastValidation">
          <summary>Prognoseprüfung an deinen gespeicherten Messungen</summary>
          <p>
            Mittlerer absoluter Fehler {{ number(analysis.forecastValidation.meanAbsoluteError) }} {{ metric.unit }}.
            Fehler bei Fortschreibung des letzten Messwerts {{ number(analysis.forecastValidation.baselineMeanAbsoluteError) }} {{ metric.unit }}.
            Mittlere Abweichung (Messung minus Schätzung) {{ number(analysis.forecastValidation.bias) }} {{ metric.unit }}.
          </p>
          <ul>
            <li
              v-for="entry in analysis.forecastValidation.cases"
              :key="entry.date"
            >
              {{ dateLabel(entry.date) }} · gemessen {{ number(entry.actual) }} · vorhergesagt {{ number(entry.predicted) }} {{ metric.unit }}
            </li>
          </ul>
        </details>
      </template>
      <p v-else>
        Erfasse deinen ersten Referenzwert. Danach entsteht hier dein Leistungsverlauf.
      </p>

      <endurance-analysis
        v-if="['run', 'cycle', 'endurance'].includes(goal.discipline)"
        :key="goal.id"
        :sensor-ready="!savedGoalIds || savedGoalIds.includes(goal.id)"
        :goal="goal"
        :goals="relatedGoals"
        :history="goalHistory"
        :catalog="catalog"
        :now="now"
        @update="updateGoal({ zones: $event })"
        @update-sensors="updateGoal({ sensorActivities: $event })"
        @sensors-loaded="loadedSensorActivities = $event"
      />
      <details class="tm-performance-guide">
        <summary>Auswertung mit Guide verstehen</summary>
        <details>
          <summary>Beschwerden, Erkrankung oder Abbruch erfassen</summary>
          <p>Hier kannst du eine Situation auch ohne Messwert dokumentieren. Die Angabe bleibt im Konto. Der Trainerexport enthält keine Gesundheitsangaben.</p>
          <form
            class="tm-fields"
            @submit.prevent="saveCheckIn"
          >
            <label>Datum der Beobachtung<input
              v-model="checkInDate"
              type="date"
              :max="today"
              required
            ></label>
            <label>Gesundheitliche Beobachtung
              <select
                v-model="checkInStatus"
                required
              >
                <option value="">Angabe auswählen</option>
                <option
                  v-for="entry in healthStatuses"
                  :key="entry.value"
                  :value="entry.value"
                >{{ entry.label }}</option>
              </select>
            </label>
            <button
              type="submit"
              class="tm-button"
            >
              Beobachtung speichern
            </button>
          </form>
        </details>
        <p
          v-if="safety.message"
          role="status"
        >
          {{ safety.message }}
        </p>
        <label>Erklärung
          <select v-model="level">
            <option value="beginner">Einfach erklärt</option>
            <option value="trained">Für erfahrene Sportler</option>
            <option value="advanced">Mit Methodik und Grenzen</option>
          </select>
        </label>
        <ul v-if="analysis.effort || analysis.reserve || analysis.recovery">
          <li v-if="analysis.effort">
            Erfasste Anstrengung {{ number(analysis.effort.first) }} → {{ number(analysis.effort.last) }} von 10
          </li>
          <li v-if="analysis.reserve">
            Erfasste Wiederholungsreserve {{ number(analysis.reserve.first) }} → {{ number(analysis.reserve.last) }}
          </li>
          <li v-if="analysis.recovery">
            Erfasste Erholung {{ number(analysis.recovery.first) }} → {{ number(analysis.recovery.last) }} von 5
          </li>
        </ul>
        <performance-guide-ranges
          :key="goal.id"
          :ranges="goal.ranges ?? []"
          :observed="latestMeasures"
          :unit="metric.unit"
          @update="updateRanges"
        />
        <p>{{ guide }}</p>
        <p v-if="recoveryCheck">
          {{ recoveryCheck }}
        </p>
        <details v-if="alignedColumns.length">
          <summary>Leistung, Trainingsreiz und Erholung im selben Zeitraum</summary>
          <p>{{ analysis.alignedPeriods.scope === 'goal' ? 'Trainingsreiz aus den zugeordneten Übungen.' : 'Trainingsreiz aus allen protokollierten Übungen. Ordne dem Ziel Übungen zu, um den Umfang einzugrenzen.' }}</p>
          <div class="tm-aligned-table">
            <table>
              <thead>
                <tr>
                  <th scope="col">
                    Kennzahl
                  </th><th
                    v-for="period in alignedColumns"
                    :key="period.from"
                    scope="col"
                  >
                    {{ dateLabel(period.from) }} bis {{ dateLabel(period.to) }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in alignedRows"
                  :key="row.key"
                >
                  <th scope="row">
                    {{ row.label }}
                  </th>
                  <td
                    v-for="period in alignedColumns"
                    :key="period.from"
                  >
                    <template v-if="period[row.key]?.count">
                      {{ number(period[row.key].median) }} {{ row.unit }} ({{ period[row.key].count }} / {{ period.measurements }} erfasst)
                    </template>
                    <template v-else>
                      Keine Angabe (0 / {{ period.measurements }})
                    </template>
                  </td>
                </tr>
                <tr>
                  <th scope="row">
                    Protokolliertes Training
                  </th><td
                    v-for="period in alignedColumns"
                    :key="period.from"
                  >
                    {{ period.training.sessions }} Einheiten · {{ period.training.sets }} Sätze oder Durchgänge · {{ number(period.training.seconds / 60) }} min erfasst
                  </td>
                </tr>
                <tr>
                  <th scope="row">
                    Anstrengung im Training
                  </th><td
                    v-for="period in alignedColumns"
                    :key="period.from"
                  >
                    <template v-if="period.training.effort.count">
                      {{ number(period.training.effort.median) }}/10 ({{ period.training.effort.count }} / {{ period.training.sets }} erfasst)
                    </template>
                    <template v-else>
                      Keine Angabe (0 / {{ period.training.sets }})
                    </template>
                  </td>
                </tr>
                <tr v-if="selectedSensorActivities.length">
                  <th scope="row">
                    Importierte Sensorzeit (getrennt vom Tagebuch)
                  </th>
                  <td
                    v-for="period in alignedColumns"
                    :key="period.from"
                  >
                    {{ number(period.sensor.covered / 60) }} min mit {{ period.sensor.metric }}
                    · {{ number(period.sensor.missing / 60) }} min ohne diesen Messwert.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </details>
        <p v-if="level !== 'beginner'">
          {{ protocolHint }}
        </p>
        <p v-if="level === 'advanced'">
          Der Trend vergleicht den Median der ersten und letzten drei Messtage des aktuellen Abschnitts.
          Ein neuer Varianten- oder Bedingungseintrag beginnt einen neuen Abschnitt.
          Die Vergleichsgrenze berücksichtigt deine relevante Änderung und die Streuung der Messreihe.
          Die Prognosespanne beruht auf vergangenen Vorhersagefehlern. Sie ist kein statistisches Konfidenzintervall.
        </p>
        <performance-block-review
          :key="goal.id"
          :goal="goal"
          :goals="relatedGoals"
          :points="analysis.points"
          :history="goalHistory"
          :catalog="catalog"
          @update="saveReview"
        />
        <p v-if="latestObservation">
          <strong>Deine letzte Beobachtung</strong> {{ latestObservation }}
        </p>
      </details>
    </template>
  </section>
</template>

<script>
import { entriesForProgram, exercisesInProgram } from '../shared/planProgress';
import { sensorMetrics, sensorZoneTimes } from '../shared/sensorActivities';
import { planGoalContext, referenceTemplates, protocolVersions, amendProtocol, correctedRecords, trainerReport } from '../shared/referenceWorkflow';
import EnduranceAnalysis from './EnduranceAnalysis.vue';
import SportTestDetails from './SportTestDetails.vue';
import PerformanceBlockReview from './PerformanceBlockReview.vue';
import { enduranceSections, skillProgress, usesDistance } from '../shared/sportAnalysis';
import PerformanceGuideRanges from './PerformanceGuideRanges.vue';
import { disciplines, performanceMetrics, measurementFields, goalMetric, referenceValue, goalAnalysis, fitnessEvidence, sameReference, guideSafety, healthStatuses, withProfileWeight } from '../shared/performanceAnalysis';

const protocols = {
  run: 'Strecke, Höhenprofil, Untergrund, Wetter und Zieltempo festhalten.',
  cycle: 'Gerät oder Strecke, Testdauer, Widerstand und Abschnittslängen festhalten.',
  endurance: 'Bewegungsform, Teststrecke oder Gerät, Dauer, Bedingungen und Messquelle festhalten.',
  strength: 'Übung, Technik, Bewegungsumfang, Wiederholungsziel und Pause festhalten.',
  wellbeing: 'Je nach Ziel Messbedingungen, Bewegung und Ausgangsposition festhalten.',
  muscle: 'Messmethode, Messstelle und Zeitpunkt festhalten.',
  skill: 'Zielposition, Hebel, Unterstützung, Gültigkeitskriterien und Seite festhalten.',
  street: 'Übung, Regelwerk, Körpergewicht und Kriterien für gültige Versuche festhalten.'
};
const newId = () => window.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);
const optionalNumber = value => Number.isFinite(value) ? value : null;

export default {
  name: 'PerformanceAnalysis',
  components: { PerformanceGuideRanges, EnduranceAnalysis, SportTestDetails, PerformanceBlockReview },
  props: {
    openSetup: Boolean,
    profileRecords: { type: Array, default: () => [] },
    goals: { type: Array, required: true }, savedGoalIds: { type: Array, default: null }, history: { type: Array, default: () => [] },
    catalog: { type: Array, default: () => [] }, plan: { type: Object, default: null }, programs: { type: Array, default: () => [] }, now: { type: Number, default: () => Date.now() }
  },
  emits: ['update'],
  data() {
    return {
      disciplines, protocols, templates: referenceTemplates, templateChoice: '', reuseChoice: '', attachChoice: '', nextProtocol: '', referenceSetup: false, personalThreshold: null, validForDays: null,
      editingId: null, editingVersion: 1, healthStatus: '', checkInStatus: '', checkInDate: '', healthStatuses, metrics: performanceMetrics, fields: measurementFields,
      loadedSensorActivities: null, draft: { discipline: 'run', metric: 'time', name: '', protocol: '', tolerance: null, target: null, exerciseIds: [], enduranceMeasure: 'speed', weightDirection: 0, customLabel: '', customUnit: '', customDirection: 0 },
      selected: null, values: {}, variant: '', conditions: '', side: '', block: '', effort: null, recovery: null, sleep: null, observation: '',
      date: '', level: 'beginner', sport: { details: {}, extras: {}, sections: [], attemptLog: [] }
    };
  },
  computed: {
    visibleGoals() { return this.plan ? this.goals.filter(goal => goal.programId === this.plan.id) : this.goals; },
    relatedGoals() { return this.goals.filter(goal => (goal.programId ?? null) === (this.goal?.programId ?? null)); },
    unassignedGoals() { return this.goals.filter(goal => !goal.programId); },
    goalProgram() { return this.programs.find(program => program.id === this.goal?.programId); },
    goalHistory() { return entriesForProgram(this.history, this.goal?.programId); },
    availableExercises() {
      const planIds = new Set(exercisesInProgram(this.plan).map(exercise => exercise.id));
      return this.exercisesFor(this.draft.discipline).slice().sort((a, b) => Number(planIds.has(b.id)) - Number(planIds.has(a.id)));
    },
    distanceBased() { return this.goal ? usesDistance(this.goal) : true; },
    goal() { return this.visibleGoals.find(goal => goal.id === this.selected) ?? this.visibleGoals[0]; },
    versions() { return this.goal ? protocolVersions(this.goal) : []; },
    currentVersion() { return this.versions.at(-1)?.version ?? 1; },
    metric() { return this.goal ? goalMetric(this.goal) : undefined; },
    protocolHint() { return protocols[this.goal?.discipline ?? this.draft.discipline]; },
    today() {
      const now = new Date();
      return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(value => String(value).padStart(2, '0')).join('-');
    },
    measuredValue() {
      if (!this.goal || !this.validSport) return null;
      return referenceValue(this.goal.metric, this.referenceValues);
    },
    referenceValues() {
      if (this.goal?.metric !== 'success' || !this.sport.attemptLog.length) return this.values;
      return { attempts: this.sport.attemptLog.length, valid: this.sport.attemptLog.filter(attempt => attempt.valid).length };
    },
    progression() { return skillProgress(this.analysis.points); },
    validSport() {
      const combined = { ...this.sport.extras, ...this.values };
      return !(Number.isFinite(combined.valid) && Number.isFinite(combined.attempts) && combined.valid > combined.attempts);
    },
    evidence() { return this.analysisGoal ? fitnessEvidence(this.analysisGoal, this.analysis.points, this.now) : null; },
    usesProfileWeight() { return this.goal?.metric === 'bodyWeight' && this.goal.measurementSource === 'profile'; },
    analysisGoal() { return this.goal ? withProfileWeight(this.goal, this.profileRecords) : null; },
    analysis() { return this.analysisGoal ? goalAnalysis(this.analysisGoal, { now: this.now, history: this.history }) : null; },
    safety() { return guideSafety(this.analysisGoal, this.now); },
    selectedSensorActivities() {
      return this.loadedSensorActivities?.goal === this.goal.id
        ? this.loadedSensorActivities.activities : this.goal.sensorActivities ?? [];
    },
    alignedColumns() { return [this.analysis.alignedPeriods?.first, this.analysis.alignedPeriods?.last].filter(Boolean).map(period => {
      const metric = this.goal.zones?.metric ?? 'heartRate';
      const sensor = this.selectedSensorActivities.reduce((summary, activity) => {
        const values = sensorZoneTimes(activity, metric, [], { start: period.from, end: period.to + 1 });
        summary.covered += values.bins[0];
        summary.missing += values.missing;
        return summary;
      }, { covered: 0, missing: 0, metric: sensorMetrics[metric].label });
      return { ...period, sensor };
    }); },
    alignedRows() {
      return [
        { key: 'performance', label: this.metric.label, unit: this.metric.unit },
        { key: 'sleep', label: 'Schlaf vor dem Test', unit: 'h' },
        { key: 'effort', label: 'Anstrengung beim Test', unit: '/10' },
        { key: 'recovery', label: 'Erholung vor dem Test', unit: '/5' },
        { key: 'reserve', label: 'Wiederholungsreserve', unit: 'Wdh.' }
      ];
    },
    variants() { return [...new Set(this.goal.records.map(record => record.variant).filter(Boolean))]; },
    conditionOptions() { return [...new Set(this.goal.records.map(record => record.conditions).filter(Boolean))]; },
    latestMeasures() {
      const last = this.analysis.points.at(-1);
      return { result: last?.value, effort: last?.effort, recovery: last?.recovery, sleep: last?.sleep };
    },
    recoveryCheck() {
      const sleep = this.analysis.alignedPeriods?.last?.sleep;
      const range = this.goal.ranges?.find(entry => entry.metric === 'sleep');
      if (!range || !sleep?.count || sleep.median >= range.minimum) return '';
      return 'Der Schlafmedian der letzten vergleichbaren Messperiode liegt mit ' + this.number(sleep.median)
        + ' Stunden unter deiner persönlichen Untergrenze von ' + this.number(range.minimum)
        + ' Stunden. Angabe vorhanden bei ' + sleep.count + ' von ' + this.analysis.alignedPeriods.last.measurements
        + ' Messungen. Schlaf ist ein möglicher Einfluss, den du im gemeinsamen Verlauf prüfen kannst.';
    },
    latestObservation() { return this.analysis.points.findLast(point => point.observation)?.observation; },
    status() {
      if (this.goal.metric === 'bodyWeight') return {
        waiting: 'Zu wenig vergleichbare Gewichtsmessungen',
        stable: 'Gewicht innerhalb der Vergleichsgrenze',
        improving: 'Gewicht entwickelt sich in Zielrichtung',
        declining: 'Gewicht entwickelt sich entgegen der Zielrichtung',
        context: 'Gemessener Gewichtsverlauf'
      }[this.analysis.trend];
      return {
        waiting: 'Zu wenig Vergleichsdaten', stable: 'Leistung innerhalb der Vergleichsgrenze',
        improving: 'Leistung entwickelt sich in Zielrichtung', declining: 'Leistung hat nachgelassen',
        context: 'Messwerte als Kontext im Verlauf'
      }[this.analysis.trend];
    },
    guide() {
      if (this.goal.metric === 'bodyWeight') return 'Vergleiche Messungen auf derselben Waage und unter ähnlichen Bedingungen. Die Kurve zeigt, wie sich das Gewicht zur gewählten Zielrichtung entwickelt.';
      if (!this.safety.repeatAllowed) return 'Vergleiche bei Bedarf deine bisherigen Aufzeichnungen. Eine neue Belastungsprobe ist hier kein nächster Schritt aus dem Guide.';
      if (this.analysis.effortIncrease || this.analysis.reservesDecline) return 'Die Leistung blieb ähnlich, erforderte zuletzt aber mehr Anstrengung oder ließ weniger Wiederholungen in Reserve. Vergleiche die letzten Belastungen, die Erholung und die Testbedingungen. Für eine spätere Vergleichsmessung sind dieselben Bedingungen nötig.';
      if (this.analysis.trend === 'declining') return 'Die letzten Referenzwerte liegen jenseits der Vergleichsgrenze in ungünstiger Richtung. Prüfe, ob sich Testbedingungen, Trainingsreiz, Erholung oder Technik verändert haben. Halte die nächste Beobachtung zusammen mit den Bedingungen fest.';
      if (this.analysis.trend === 'stable') return 'Die Leistung liegt im bisherigen Schwankungsbereich. Prüfe im Wochenverlauf, wie regelmäßig du den für dein Ziel relevanten Reiz gesetzt hast. Vergleiche zuerst Umfang, Intensität und Ausführung. Wenn du eine Veränderung erprobst, halte sie für einen späteren Vergleich nach derselben Messvorgabe fest.';
      if (this.analysis.trend === 'improving') return 'Der Referenzwert hat sich über die Vergleichsgrenze hinaus in Zielrichtung bewegt. Prüfe vor dem nächsten Block, ob sich auch die Erholung und Anstrengung im gewünschten Bereich bewegen. Beobachte den nächsten Referenzwert nach derselben Vorgabe.';
      if (this.analysis.trend === 'context') return 'Dieser Wert hilft, den Verlauf einzuordnen. Beurteile ihn gemeinsam mit deiner sportlichen Zielmessung.';
      return 'Für eine Trendaussage braucht dieses Ziel mindestens sechs vergleichbare Messtage über drei Wochen. Erfasse weitere Werte nach deiner Testvorgabe. Änderungen an Variante oder Bedingungen bleiben im Diagramm sichtbar.';
    },
    chartRange() {
      const values = this.analysis.points.map(point => point.value);
      if (this.goal.target != null) values.push(this.goal.target);
      return [Math.min(...values), Math.max(...values)];
    },
    chart() {
      const points = this.analysis.points;
      if (!points.length) return [];
      const start = points[0].date;
      const span = Math.max(1, points.at(-1).date - start);
      return points.map(point => ({ ...point, x: 20 + 600 * (point.date - start) / span, y: this.chartY(point.value) }));
    },
    edges() {
      const previous = new Map();
      return this.chart.flatMap(to => {
        const side = to.side ?? '';
        const from = previous.get(side);
        previous.set(side, to);
        return from && sameReference(this.goal, from, to) ? [{ from, to }] : [];
      });
    }
  },
  watch: {
    'plan.id'() {
      this.selected = null;
      this.referenceSetup = false;
      this.attachChoice = '';
      if (this.$refs.referenceSetup) this.$refs.referenceSetup.open = false;
      this.resetMeasurement();
    },
    goal: {
      immediate: true,
      handler(goal) {
        this.personalThreshold = goal?.tolerance ?? null;
        this.validForDays = goal?.validForDays ?? null;
      }
    }
  },
  mounted() {
    this.resetMeasurement();
    if (this.openSetup && this.plan && !this.plan.archived) this.$nextTick(() => this.openFromHistory());
  },
  methods: {
    optionalNumber,
    planExerciseIds() {
      const selectable = new Set(this.exercisesFor(this.draft.discipline).map(exercise => exercise.id));
      return exercisesInProgram(this.plan).map(exercise => exercise.id).filter(id => selectable.has(id));
    },
    attachment() {
      return planGoalContext(this.plan);
    },
    attachGoal() {
      const goal = this.unassignedGoals.find(entry => entry.id === this.attachChoice);
      if (!goal || !this.plan || this.plan.archived) return;
      this.$emit('update', this.goals.map(entry => entry.id === goal.id ? { ...entry, ...this.attachment() } : entry));
      this.selected = goal.id;
      this.attachChoice = '';
      this.resetMeasurement();
      this.$nextTick(() => this.$refs.heading.focus());
    },
    openGoalFromReview(id) {
      this.selected = id;
      this.$nextTick(() => this.openFromHistory());
    },
    openFromHistory(template = null) {
      if (this.goal && !this.goal.records.length && this.$refs.measurement) {
        this.$refs.measurement.open = true;
        this.$refs.measurement.querySelector('input')?.focus();
      } else if (this.goal || !this.$refs.referenceSetup) {
        this.$refs.heading.focus();
      } else {
        this.$refs.referenceSetup.open = true;
        if (template) {
          this.templateChoice = template;
          this.applyTemplate();
        }
        this.$refs.templateSelect.focus();
      }
    },
    number(value) { return value.toLocaleString('de-DE', { maximumFractionDigits: 2 }); },
    dateLabel(date) { return new Date(date).toLocaleDateString('de-DE'); },
    fieldLabel(field) {
      if (field === 'customValue') return this.metric.label + ' (' + this.metric.unit + ')';
      if (field === 'workload') return this.distanceBased ? 'Konstantes Tempo (km/h)' : 'Konstante Leistung (W)';
      if (field !== 'first' && field !== 'last') return this.fields[field][0];
      const section = field === 'first' ? 'ersten Abschnitt' : 'letzten Abschnitt';
      return this.distanceBased ? 'Tempo im ' + section + ' (km/h)' : 'Leistung im ' + section + ' (W)';
    },
    chartY(value) {
      const [min, max] = this.chartRange;
      return max === min ? 80 : 140 - 120 * (value - min) / (max - min);
    },
    exercisesFor(discipline) {
      return this.catalog.filter(exercise => exercise.selectable !== false
        && (discipline !== 'endurance' || exercise.measurement === 'cardio'));
    },
    changeExercises(event) {
      const exerciseIds = [...event.target.selectedOptions].map(option => option.value);
      if (this.goal.discipline === 'endurance' && !exerciseIds.length) {
        for (const option of event.target.options) option.selected = this.goal.exerciseIds.includes(option.value);
        return;
      }
      this.updateGoal({ exerciseIds });
    },
    changeDiscipline() {
      this.draft.metric = disciplines[this.draft.discipline].metrics[0];
      this.draft.exerciseIds = this.planExerciseIds();
    },
    changeWeightDirection(value) {
      this.draft.weightDirection = Number(value);
      const weightTemplates = this.templates.filter(template => template.metric === 'bodyWeight');
      if (this.draft.name && !weightTemplates.some(template => template.name === this.draft.name)) return;
      this.draft.name = weightTemplates.find(template => (template.weightDirection ?? 0) === this.draft.weightDirection).name;
    },
    applyTemplate() {
      const template = this.templates.find(entry => entry.id === this.templateChoice);
      if (!template) return;
      this.referenceSetup = true;
      Object.assign(this.draft, { discipline: template.discipline, metric: template.metric, name: template.name,
        protocol: template.protocol, exerciseIds: [], target: null, tolerance: null, weightDirection: template.weightDirection ?? 0,
        customLabel: template.customLabel ?? '', customUnit: template.customUnit ?? '', customDirection: template.customDirection ?? 0 });
      this.draft.exerciseIds = this.planExerciseIds();
    },
    reuseProtocol() {
      const reuse = this.goals.find(entry => entry.id === this.reuseChoice);
      if (!reuse) return;
      this.referenceSetup = true;
      for (const field of Object.keys(this.draft)) {
        if (field !== 'name' && field !== 'target' && reuse[field] !== undefined) this.draft[field] = reuse[field];
      }
      const valid = new Set(this.exercisesFor(this.draft.discipline).map(exercise => exercise.id));
      this.draft.exerciseIds = reuse.exerciseIds?.length
        ? reuse.exerciseIds.filter(id => valid.has(id)) : this.planExerciseIds();
      this.draft.name = '';
      this.draft.target = null;
    },
    saveProtocol() {
      const changes = amendProtocol(this.goal, this.nextProtocol, Date.now());
      if (!changes) return;
      this.updateGoal(changes);
      this.nextProtocol = '';
      this.resetMeasurement();
    },
    previousResult(change) { return referenceValue(this.goal.metric, change.snapshot.values); },
    downloadReport() {
      const points = this.analysis.points.map(point => ({ ...point, unit: this.metric.unit }));
      const url = URL.createObjectURL(new Blob([trainerReport(this.goal, points, this.history, this.catalog)], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'trainingsmanager-trainerbericht-' + this.today + '.csv';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    editMeasurement(point) {
      this.editingId = point.id;
      this.editingVersion = point.protocolVersion ?? 1;
      this.date = new Date(point.date).toISOString().slice(0, 10);
      this.values = { ...point.values };
      this.sport = {
        details: { ...point.details }, extras: { ...point.extras },
        sections: (point.sections ?? []).map(section => ({ ...section })),
        attemptLog: (point.attemptLog ?? []).map(attempt => ({ ...attempt }))
      };
      for (const field of ['variant', 'conditions', 'side', 'block', 'observation']) this[field] = point[field] ?? '';
      for (const field of ['effort', 'recovery', 'sleep']) this[field] = point[field] ?? null;
      this.healthStatus = point.healthStatus ?? '';
      this.$refs.measurement.open = true;
      this.$refs.measurement.querySelector('input')?.focus();
    },
    createGoal() {
      if (this.draft.discipline === 'endurance' && !this.draft.exerciseIds.length) return;
      const { weightDirection, ...draft } = this.draft;
      const goal = {
        ...draft, ...this.attachment(), exerciseIds: draft.exerciseIds.slice(),
        ...(draft.metric === 'bodyWeight' ? { weightDirection } : {}),
        tolerance: optionalNumber(draft.tolerance), target: optionalNumber(draft.target), id: newId(), records: []
      };
      this.$emit('update', [...this.goals, goal]);
      this.selected = goal.id;
      this.referenceSetup = false;
      Object.assign(this.draft, { name: '', protocol: '', tolerance: null, target: null, exerciseIds: [], weightDirection: 0 });
      this.resetMeasurement();
    },
    sectionsFor(point) { return enduranceSections(this.goal.discipline, point.sections, this.distanceBased); },
    resetMeasurement() {
      this.editingId = null;
      this.healthStatus = '';
      this.date = this.today;
      this.checkInStatus = '';
      this.checkInDate = this.today;
      this.values = {};
      this.sport = { details: { ...(this.goal?.records.at(-1)?.details ?? {}) }, extras: {}, sections: [], attemptLog: [] };
      delete this.sport.details.phase;
      this.effort = this.recovery = this.sleep = null;
      this.observation = '';
      this.variant = this.goal?.records.at(-1)?.variant ?? '';
      this.conditions = this.goal?.records.at(-1)?.conditions ?? '';
      this.side = '';
      this.block = this.goal?.records.at(-1)?.block ?? '';
    },
    updateRanges(ranges) { this.updateGoal({ ranges }); },
    saveReview(review) {
      const current = this.goal.review;
      const archive = this.goal.reviewHistory ?? [];
      if (current && (current.from !== review.from || current.to !== review.to)) {
        const previous = archive.filter(entry => entry.from !== current.from || entry.to !== current.to);
        this.updateGoal({ review, reviewHistory: [...previous, current] });
      } else {
        this.updateGoal({ review });
      }
    },
    updateGoal(changes) {
      this.$emit('update', this.goals.map(goal => goal.id === this.goal.id ? { ...goal, ...changes } : goal));
    },
    saveCheckIn() {
      if (!this.checkInStatus || !this.checkInDate) return;
      const date = this.checkInDate === this.today ? Date.now() : new Date(this.checkInDate + 'T12:00:00Z').getTime();
      const checkIn = { date, status: this.checkInStatus };
      const previous = this.goal.checkIns ?? (this.goal.checkIn ? [this.goal.checkIn] : []);
      this.updateGoal({ checkIn, checkIns: [...previous, checkIn] });
      this.checkInStatus = '';
    },
    saveMeasurement() {
      if (this.measuredValue == null) return;
      const record = {
        id: this.editingId ?? newId(), protocolVersion: this.editingId ? this.editingVersion : this.currentVersion,
        date: new Date(this.date + 'T12:00:00Z').getTime(), values: { ...this.referenceValues },
        variant: this.variant, conditions: this.conditions, side: this.side, block: this.block, effort: optionalNumber(this.effort),
        healthStatus: this.healthStatus || null,
        details: this.sport.details, extras: this.sport.extras, sections: this.sport.sections, attemptLog: this.sport.attemptLog,
        recovery: optionalNumber(this.recovery), sleep: optionalNumber(this.sleep), observation: this.observation
      };
      this.updateGoal({ records: correctedRecords(this.goal.records, record, Date.now()) });
      this.resetMeasurement();
    }
  }
};
</script>

<style scoped>
.tm-aligned-table { overflow-x: auto; }
.tm-aligned-table th, .tm-aligned-table td { padding: .35rem; text-align: left; }
.tm-reference-shortcuts,
.tm-reference-form {
  display: grid;
  max-width: 52rem;
  gap: .9rem 1rem;
  align-items: start;
  margin: .75rem 0 1rem;
}
.tm-reference-shortcuts { grid-template-columns: minmax(0, 1fr) max-content; }
.tm-reference-shortcuts button { align-self: end; }
.tm-reference-form { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.tm-reference-wide { grid-column: 1 / -1; }
.tm-reference-form label { align-content: start; }
.tm-reference-form textarea {
  width: 100%;
  min-height: 5rem;
  padding: .5rem .65rem;
  border: 1px solid #ad9886;
  border-radius: 9px;
  color: var(--tm-ink);
  background: #fdfaf5;
  font: inherit;
  font-size: 1rem;
  font-weight: normal;
  resize: vertical;
}
.tm-reference-catalog {
  min-width: 0;
  padding: .75rem 1rem;
  border: 1px solid var(--tm-line);
  border-radius: 9px;
}
.tm-reference-catalog legend { width: auto; margin: 0; padding: 0 .35rem; font-size: .95rem; font-weight: 700; }
.tm-reference-catalog select { min-height: 7rem; }
.tm-reference-form p.tm-reference-hint { margin: -.55rem 0 0; font-size: .9rem; }
.tm-reference-save { grid-column: 1 / -1; justify-self: start; }
.tm-performance :deep(.tm-fields) { align-items: start; grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr)); }
.tm-performance :deep(.tm-fields > .tm-button) { justify-self: start; }
@media (max-width: 600px) {
  .tm-reference-form, .tm-reference-shortcuts { grid-template-columns: minmax(0, 1fr); }
  .tm-reference-shortcuts button { justify-self: start; }
}
.tm-performance details { margin-block: 1rem; }
.tm-performance h3 { margin-top: 1rem; }
.tm-performance-chart { width: 100%; max-height: 16rem; color: var(--tm-primary, #17665a); fill: currentColor; }
.tm-performance-line { stroke: currentColor; stroke-width: 2; }
.tm-performance-target { stroke: currentColor; stroke-width: 1; stroke-dasharray: 6 6; }
</style>
