# Abnahmematrix des Trainingsmanagers

Der Browser prüft den Produktions- oder Entwicklungsbuild über dieselben Adressen wie die App. Bei simulierten Antworten prüft der Test die Bedienung und Nachrichten im Browser. Der separate Kontotest mit MailHog und vorhandene PHP-Integrationstests prüfen zusätzlich die jeweils echte Symfony-Strecke. Die Verwaltungstests schreiben in simulierte Antworten und verändern die lokale Datenbank nicht.

Die fachlichen Sollfälle für Wochenvergleich, Leistungsverlauf, Prognosen und Guide stehen in der [Abnahme der Trainingsanalyse](trainingsanalyse-abnahme.md).

## Erreichbare Seiten und Rollen

[Ausführbares Seiteninventar](../tests/browser/route-matrix.cjs) und [Browsertests pro Adresse und Rolle](../tests/browser/route-matrix.spec.js). Ein Test gleicht das Inventar mit den Pfaden der Vue-Routen ab. Öffentliche Adressen werden als Gast geprüft. Bei geschützten Adressen prüft die Matrix den Gast mit Anmelderückkehr, das berechtigte Konto und bei Verwaltungsseiten den verweigerten Zugriff mit einem gewöhnlichen Konto.

| Bereich | Seiten und Einstiege | Abgedeckte Zustände |
|---|---|---|
| Übersicht | `/`, `/home` | Weiterleitung, Gast, Konto, erster Einstieg, geplant, Ruhetag, Teilabschluss |
| Bibliothek | `/uebungen`, `/muskeln/:id` | Gastvorschau, Filter, keine Treffer, weitere Ergebnisse, Übungsbilder, Ausrüstung, Varianten, Anatomie, Fehler und Filterrückkehr |
| Training | `/training` | Gastbeispiel, persönlicher Vorschlag, freies Training, geplante Einheit, aktive Einheit, Pause, Timer, Abschluss |
| Einstieg | `/einstieg` | Ziel, Ort, Gerät, Zeitlimit, Vorschlag, Änderung, Auslassen, Ersatz und Rückkehr |
| Pläne | `/trainingsplaene` | Standard, Split, Planvorschlag, Übungszuordnung, Tage, Wochenprüfung, Kalender, Aktivierung, mehrwöchige Blöcke |
| Verlauf | `/verlauf` | Leerer Verlauf, abgeschlossene und teilweise absolvierte Einheiten, Datums- und Übungsfilter, Kraft, Ausdauer, Blockarchiv |
| Konto | `/users`, `/login`, `/logout`, `/register`, `/passwort-vergessen`, `/passwort-neu` | Einstieg, Anmeldung, Abmeldung, Registrierung, Ablehnung, Weiterleitung, Anforderung und ungültiger Link |
| Verwaltung | `/admin`, `/uebungen/finden`, `/admin/exercises`, `/admin/exercise-types`, `/admin/exercise-options`, `/admin/devices`, `/admin/device-groups`, `/admin/device-options`, `/admin/muscle`, `/admin/muscle-groups`, `/admin/training-plan-layouts`, `/admin/contacts`, `/training-plans`, `/training-plans/index` | Weiterleitungen, Rechte, Listen, leer, Ladefehler, Wiederholung, sichtbare Einstiege zur Bearbeitung |
| API-Oberfläche | `/authentication_token`, `/api` | Tokenformular mit Ablehnung und Wiederholung, öffentlich ausgelieferte Dokumentation |
| Fehlerseiten | `/kein-zugriff`, unbekannte Adresse | Verständlicher Hinweis und Rückkehr zur Übersicht |

## Abläufe und Nachweise

Die Tabelle benennt getestete Übergänge. Das bloße Laden einer Seite zählt nur als Seitenprüfung.

| Ablauf | Varianten und Fehlerfälle | Ausführbare Nachweise |
|---|---|---|
| Eine Einheit finden | Echter veröffentlichter Vorschlag mit Bildern, fehlende Übung, fehlender Ersatz, geänderte Ausrüstung, alles auslassen und wiederherstellen, Gast und Konto | [Einstieg](../tests/browser/beginner-guide.spec.js), [Beispiel](../tests/browser/starter.spec.js), [Übergänge](../tests/browser/route-regressions.spec.js) |
| Erste Einheit und Rückkehr | Vorschlag in Training übernehmen, Fokus auf erste Übung, Aufzeichnung, Wiederaufnahme nach Reload, Timer, komplett übersprungenes Training, Teilabschluss, Rücksprung zum Vorschlag und spätere Übernahme | [Trainingstiefe](../tests/browser/training-depth.spec.js), [Gast](../tests/browser/guest.spec.js), [Übergänge](../tests/browser/route-regressions.spec.js) |
| Konto | Registrierung mit Rückkehrziel, Serverablehnung, falsche Zugangsdaten, vorübergehender Serverfehler, ungültiger Mail-Link, Wiederholung, Gastresultat nach Fehler übernehmen | [Konto](../tests/browser/account.spec.js), [Gastübernahme](../tests/browser/guest.spec.js), [Echter Mailweg](../tests/browser/account-mail.spec.js), [Symfony-Anmeldung](../tests/integration/Controller/SecurityControllerTest.php) |
| Übersicht | Mobiler Erststart, noch offene Einheiten, absolviert, teilweise absolviert, geplanter nächster Tag | [Übersicht](../tests/browser/dashboard.spec.js), [Darstellung](../tests/browser/accessibility.spec.js) |
| Übungen und Ausrüstung | Kombination von Suchbegriff, Trainingsbereich, Gerät und Typ, leere Trefferliste, Vorschau, Bilder, alternative Geräte, unveröffentlichte Übung, Rückkehr aus Anatomie | [Bibliothek](../tests/browser/library.spec.js), [Anatomie](../tests/browser/anatomy.spec.js), [Ausführung](../tests/browser/instructions.spec.js), [Veröffentlichung](../tests/browser/catalogue-publication.spec.js) |
| Freies Training | Übung hinzufügen, gespeicherte Einheit vorab ansehen, Entwurf ersetzen und wiederherstellen, konkrete Blockwoche übernehmen, Start | [Freies Training](../tests/browser/free-training.spec.js), [Blockimport](../tests/browser/training-depth.spec.js) |
| Standard und Split | Vorlage, eigener Name, fehlende Übungen oder Tage, Aktivierung, Wochentage, zwei Einheiten am gleichen Tag, Rücksprung aus der Bibliothek, Einfluss anderer Übungen | [Planung](../tests/browser/planning.spec.js), [Belastung](../tests/browser/balance.spec.js), [Begleiteter Plan](../tests/browser/beginner-guide.spec.js) |
| Trainingsblock | Unterschiedliche Vorgaben je Woche, Übung zur richtigen Woche hinzufügen, Nachholtermin, aktiver Plan, Soll-Ist, getrennte beendete und offene Einheiten, Plan löschen und historische Vorgabe behalten | [Trainingstiefe](../tests/browser/training-depth.spec.js), [Blockberechnung und Konflikte](../assets/js/tests/shared/trainingBlocks.test.js) |
| Trainingsdurchführung | Vorgaben ändern, erfassen, Pause, überspringen, rückgängig machen, leichtere Variante, Timer, optionale Strecke, ungültige Zeitsprünge am Laufband, früheren Durchgang bei laufendem Timer korrigieren | [Training](../tests/browser/workout.spec.js), [Trainingstiefe](../tests/browser/training-depth.spec.js), [Geführte Rückmeldung](../tests/browser/beginner-guide.spec.js) |
| Verlauf und Vergleich | Vergleich von Kraftsätzen mit Aufwand und Gewicht, Auswahl älterer Referenz, Laufbandabschnitte mit unbekannter Steigung, teilweise absolvierte Einheiten, Datums- und Übungsfilter | [Verlauf](../tests/browser/progress.spec.js), [Kraftvergleich](../tests/browser/training-depth.spec.js) |
| Speicherung | Temporäres Speicherversagen, Wiederholung, Konkurrenz zwischen zwei Ständen, Auswahl der übernommenen Änderung, Rückkehr aus fehlgeschlagenem Gastimport | [Konflikt und Wiederholung](../tests/browser/workspace-conflict.spec.js), [Gastübernahme](../tests/browser/guest.spec.js), [Speichermodelle](../assets/js/tests/components/TrainingWorkspacePersistence.test.js) |
| Verwaltung | Admin, Gast und gewöhnliches Konto, Eintritt in Listen, Ladefehler, leere Liste, Anlegen, fehlerhafter Speicherversuch, Wiederholung, Löschen für die in der Datensatzmatrix angegebenen Ressourcen, Upload-Ablehnung und erneuter Versuch bei Übungen und Geräten | [Rechte](../tests/browser/route-matrix.spec.js), [Datensätze](../tests/browser/admin-record-matrix.spec.js), [Medien im Übungseditor](../assets/js/tests/components/ExerciseEditorMedia.test.js) |
| Responsive Bedienung | 320, 820 und 1440 Pixel, sichtbare Fokusnavigation, beschriftete Felder, 200 Prozent Vergrößerung, mobiler Fokus beim Trainingsstart | [Barrierefreiheit](../tests/browser/accessibility.spec.js), [Mobiler Start](../tests/browser/route-regressions.spec.js) |

## Backendpfade

| Bereich | Routen | Nachweis |
|---|---|---|
| Kontozugang | `/login` POST, `/logout`, `/register` POST für die Verwaltung, `/api/login_check`, `/api/token/refresh`, `/api/refresh`, `/api/account/register` | [Symfony-Integration](../tests/integration/Controller/SecurityControllerTest.php), [Konto mit MailHog](../tests/browser/account-mail.spec.js), [Kontofehler](../tests/browser/account.spec.js) |
| Wiederherstellung | `/api/account/password/request`, `/api/account/password/reset` | [Konto mit MailHog](../tests/browser/account-mail.spec.js), [Rückkehrziel und externe Zielablehnung](../tests/browser/route-regressions.spec.js) |
| Gasttraining | `/api/training-workspace/demo`, `/api/training-workspace/demo/aktiv`, `/api/training-workspace/starters`, `/api/training-workspace/guidance` | [Gastsitzung](../tests/unit/Controller/TrainingExampleSessionTest.php), [Einstieg](../tests/browser/beginner-guide.spec.js), [Wiederaufnahme und Abschluss](../tests/browser/training-depth.spec.js) |
| Trainingsdaten | `/api/training-workspace` GET und PUT, `/api/training-workspace/catalog`, `/api/training-workspace/catalog/{id}/muscles`, `/api/training-workspace/devices/{id}/exercises`, `/api/training-workspace/muscles/{id}` | [Backendvalidierung](../tests/unit/Controller/TrainingWorkspaceControllerTest.php), [Anatomie](../tests/browser/anatomy.spec.js), [Übungsdetails](../tests/browser/instructions.spec.js), [Speicherkonflikt](../tests/browser/workspace-conflict.spec.js). Die Browserdoubles für Muskeldaten und Geräte sind kein separater Datenbanknachweis. |
| Verwaltungsressourcen | `/api/{ressource}`, `/api/{ressource}/{id}`, Medien- und Muskelzuordnungsrouten | [Datensatzmatrix](../tests/browser/admin-record-matrix.spec.js), [Editor und Medien](../assets/js/tests/components/ExerciseEditorMedia.test.js). Die Datensatzmatrix prüft Browserinteraktionen und Requests gegen isolierte Antworten. |

## Browserlauf mit isolierter Testdatenbank

`bash tests/browser/run-admin-backend.sh tests/browser/account-mail.spec.js` startet einen Browserworker. Der Testserver verwendet die vorhandene Docker-Konfiguration, die Testdatenbank und ein temporäres Verzeichnis für Uploads.

| Ablauf | Nachweis |
|---|---|
| Gespeicherte Pläne | Anlage und Bearbeitung mit Normal- und Splitvorlage, erneutes Laden der Seite und Löschen unter Erhalt der gemeinsam nutzbaren Vorlage. Die Browserregression prüft außerdem HTTP 422 mit erneuter Speicherung. [Browserregression](../tests/browser/admin-record-matrix.spec.js), [Test mit Datenbank](../tests/browser/admin-backend.spec.js) |
| Geräte- und Übungsbilder | Textdatei ablehnen, PNG hochladen, Gerätegruppe oder Übungstyp zuordnen und speichern. Der Test ruft die Bilddatei erneut ab, vergleicht ihren Inhalt und prüft das Löschen einschließlich einer Wiederholung. [Test mit Datenbank](../tests/browser/admin-backend.spec.js) |
| Verwaltungs-API | Die 20 registrierten Sammlungen liefern als Gast HTTP 401 und sind nach Anmeldung als Administrator lesbar. Ein gesonderter Test speichert alternative Ausrüstung, Gerätewerte und Übungsvorgaben und liest sie erneut aus. [Test mit Datenbank](../tests/browser/admin-backend.spec.js) |
| Muskeln und Beanspruchung | Muskel unabhängig von Übungen anlegen und einer Gruppe zuordnen. Fehlende Gruppenfarbe und ungültige Beanspruchungsstufe ablehnen. Die Übungszuordnung separat anlegen, ändern und entfernen. [Test mit Datenbank](../tests/browser/admin-backend.spec.js) |
| Konto und Gasttraining | Passwort-Reset mit MailHog, Rückkehr mit bereits aufgezeichnetem Gastdurchgang und erneuter Aufruf des gespeicherten Verlaufs. Der zweite Kontoweg prüft den Speicherkonflikt zwischen zwei Browserkontexten. [MailHog](../tests/browser/account-mail.spec.js) |
| Zeitmessung und Ansagen | Simulierter Zeitsprung bei laufendem Timer und Statusmeldungen für den Start, Seitenwechsel und das Erreichen der Zielzeit. Mit Chrome und Orca im isolierten Desktop wurde je eine Sprachausgabe zum Timerstart und zur Zielzeit aufgezeichnet. [Browserregression](../tests/browser/route-regressions.spec.js), [Seitenwechsel und Satzpause](../tests/browser/workout.spec.js) |

## Grenzen des aktuellen Nachweises

- Die URL-Matrix gleicht das Inventar der Vue-Seiten ab. Die Testvarianten für Aktionen, Eingaben und Datenzustände stehen in der Ablauftabelle.
- Schreiboperationen und Zuordnungen außerhalb der oben aufgeführten Abläufe sind bislang teilweise mit kontrollierten API-Antworten geprüft. Dieser Nachweis deckt die echte Persistenz dieser Pfade nicht ab.
- Die Prüfung des Timers simuliert einen Zeitsprung im Browser. Verhalten bei Gerätesperre und Screenreader auf einem physischen Handy sind damit nicht geprüft.
