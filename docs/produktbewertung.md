# Bewertung aus drei Trainingsperspektiven

Die Agenten haben den lokalen Build nacheinander geprüft. Sie haben öffentliche Wege am laufenden Stack und Kontowege mit isolierten Browserdaten durchgespielt. Die Einschätzung unterscheidet beobachtete Fehler, sichtbare Eigenschaften der Oberfläche und Wünsche. Es fand kein Praxistest mit echten Sportlern oder physischen Geräten statt.

Der aktuelle Umsetzungs- und Teststand der reproduzierten Befunde steht in der [Abnahmematrix](abnahmematrix.md).

## Trainingsanfänger

Der Vorschlag zeigt Gerätebedarf, Position und Anleitung. Ein Gast kann eine passende Einheit starten, Ergebnisse erfassen und den Timer nach dem Neuladen fortsetzen.

- „Zurück zu meinem Vorschlag“ löschte nach einem Teilabschluss das Gastergebnis. Nach der Rückkehr gab es keine Kontoübernahme mehr. Der Rücksprung soll das Ergebnis behalten.
- Der Wechsel von Studio mit Laufband zu draußen ließ den alten Laufbandvorschlag startbar. Die Auswahl soll bei geänderten Antworten eine Aktualisierung verlangen.
- Auf 375 Pixel Breite war unmittelbar nach dem Start unten „Satz erfassen“ sichtbar, die Ausgangsposition lag oberhalb des Viewports. Der Fokus soll bei der Vorbereitung der neuen Übung landen.
- Im Code enthält der E-Mail-Link für die Passwort-Wiederherstellung das Token und kein Rückkehrziel. Die Rückkehr zur Kontoübernahme soll auch über den Mailweg erhalten bleiben.
- Im DOM aktualisiert der Timer einen Statusbereich sekündlich. Ein Screenreader-Test soll prüfen, ob automatische Ansagen sinnvoll auf Start, Seitenwechsel, Ziel und Pause beschränkt werden können.
- Beispieltraining und persönlichen Vorschlag eindeutig benennen. Platz, Boden und Hilfsmittel in der Vorschau zeigen. Einheiten vollständig im Stehen oder Sitzen zusammenstellen können. Bei leeren Suchergebnissen den betroffenen Filter nennen. Freies Training vor dem Start mit Reihenfolge, Dauer und Startwerten zusammenfassen. Die normale Trainingswoche und den Block verständlich unterscheiden. Im Verlauf nach Unsicherheit zur Anleitung oder leichteren Variante zurückführen. Verbindungsfehler und Speicherstatus verständlich anzeigen.
- Gewünscht sind ein Probedurchgang ohne Protokollierung, Ton oder Vibration bei Timer und Pause, Wiedereinstieg nach ausgelassenen Tagen, verschiebbare Kalendererinnerung und eine in Alltagssprache formulierte Fortschrittsansicht zum persönlichen Ziel.

## Erfahrener Sportler

Standard- und Splitpläne, freies Training, gezielte Zuordnung zu einer Blockwoche und der Kraftsatzvergleich sind nutzbar. Änderungen sollen zwischen Planung, Erfassung und Verlauf mit weniger Zwischenschritten möglich sein.

- An einem Tag mit zwei Einheiten führt ein gemeinsamer Knopf zunächst zur Trainingsseite. Pro Einheit sind eine klare Statusanzeige und ein direkter Start nützlich. Der Schnellzugriff auf freies Training soll bei aktivem Plan erreichbar bleiben.
- Anstrengung ist hinter „Werte für diesen Satz ändern“ verborgen. Sie soll als regulärer Protokollwert neben Wiederholungen und Gewicht erreichbar sein.
- 18 Verlaufseinträge erscheinen gemeinsam. Die Zeitwahl umfasst Gesamtverlauf, vier Wochen und drei Monate. Wochengruppen, Filter nach Plan, Status und genauerem Zeitraum sowie eine begrenzte Ergebnisliste sollen längere Verläufe handhabbar machen.
- Der Kraftvergleich bietet Referenzen nach Datum, Uhrzeit und Name. Der Laufbandvergleich zeigt die letzten zwei Einheiten anhand des Kalendertags. Beide Vergleiche sollen dieselbe Auswahl anbieten.
- Im Kalender die Wirkung einer Änderung auf den einzelnen Termin oder das Wochenmuster zeigen. Belastungshinweise mit den auslösenden Übungen und Sätzen verknüpfen. Bei Konflikten die betroffenen Sätze und Felder samt Speicherzeit zeigen und eine Kopie des Entwurfs erhalten. Das Rückkehrziel im Konto sichtbar machen. Auf kleinen Geräten gefährliche Aktionen wie Verwerfen räumlich vom Erfassen trennen.
- Gewünscht sind kopierbare, versionierte Vorlagen, Kalenderexport, Ausrüstungsprofile für Studio und Reise, Favoriten, Alternativen nach Bewegung und Gerät, verschiedene Vorgaben je Satz, Supersätze und flexible Pausen, letzte Vergleichswerte direkt im Training, optionale Belastungs- und Tempozielwerte, Tagesform und Notizen, CSV-Export sowie Offline-Protokollierung mit verständlichem Abgleich.

## Leistungssportler

Unterschiedliche Blockwochen, Nachholtermine und rückwirkende Korrekturen ließen sich im Browser nachvollziehen. Historische Sollwerte bleiben nach Verschieben oder Löschen eines Plans verfügbar. Für die nächste Trainingsentscheidung fehlen weitere Angaben zum Kontext der Sätze.

- Ein Tag mit zwei Einheiten zeigte den abgeschlossenen Beintag und den offenen Rückentag. Die Übersicht bot eine gemeinsame Aktion. Status und Start, Fortsetzen oder Nachholen sollen pro Termin erreichbar sein.
- Gewicht, Wiederholungen und Pause gelten gemeinsam für alle Sätze einer Übung. Für Warm-up, Top- und Back-off-Sätze braucht es einzelne Vorgaben und optional Wiederholungsbereiche oder eine Zielanstrengung.
- 100 kg × 6 mit unbekannter Anstrengung und 110 kg × 3 bei 8/10 standen korrekt nebeneinander. Für die Einordnung fehlen Satzrolle, geplante Vorgabe und Blockphase.
- Der Übungsvergleich gruppiert nach Anzeigenamen. Eine stabile Übungs-ID soll verhindern, dass eine Umbenennung ihren bisherigen Verlauf aufteilt.
- Letzte vergleichbare Werte und schnelle Gewichtsänderungen am aktuellen Satz anzeigen. Geplante, ersetzte und ausgelassene Übungen unterscheiden. In der Blockauswertung einzelne Versuche erreichbar machen und die Berechnungsregel anzeigen. Bei Konflikten Felder pro Termin oder Satz und Stand mit Zeit und Gerät zeigen. Blockwoche und Vergleichsauswahl beim Wiederöffnen erhalten. In langen Blöcken eine kompakte Wochenauswahl anbieten.
- Gewünscht sind über mehrere Wochen anwendbare Änderungen mit Vorschau, benannte Entlastungs- und Testwochen, feste Terminidentität samt Uhrzeit und einmaliger Verschiebung, geplante Folgeböcke, Zeit- und Geräteprofile auch jenseits des Laufbands, dokumentierte Formeln für Bestleistungen und Belastungstrends, optionaler Datenexport, gezielte Freigaben für einen Trainer und Offline-Training mit kontrolliertem Abgleich.

Die Bewertung enthält keine Messung auf gesperrten Smartphones, keine Beurteilung einer echten Funkunterbrechung und keine erneute Prüfung mit Screenreader. Die professionelle Prüfung meldete bei gefüllten Ansichten auf 320, 820 und 1440 Pixeln keinen horizontalen Überlauf und bei sechs automatisierten Prüfungen keine Verstöße gegen die ausgewählten Regeln.
