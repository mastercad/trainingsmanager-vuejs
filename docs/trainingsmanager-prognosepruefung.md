# Prognoseprüfung mit öffentlichen Raddaten

Für eine Prüfung an realen Messdaten wurden die Aktivitätsmetadaten aus [GoldenCheetah OpenData](https://github.com/GoldenCheetah/OpenData), hier aus der [öffentlichen Parquet-Aufbereitung](https://huggingface.co/datasets/ajto/GoldenCheetah), verwendet. Die Auswertung speichert und veröffentlicht keine einzelnen Sportlerdaten.

Die Zielgröße war der beste aufgezeichnete 20-Minuten-Leistungswert der längsten Fahrt pro Sportler und Tag. Virtuelle Fahrten und als „Bike“ gekennzeichnete Fahrten wurden getrennt ausgewertet. Für jeden Vorhersagefehler liefen nur Daten ein, die zum Vorhersagezeitpunkt bereits vorlagen. Die beobachteten Zielmessungen lagen fünf bis neun Tage nach dem jeweiligen Ausgangspunkt.

| Gruppe | Verläufe mit auswertbaren Rücktests | Rücktests | Trendfortschreibung, mittlerer Fehler | Letzten Wert fortschreiben, mittlerer Fehler |
|---|---:|---:|---:|---:|
| Virtuelle Fahrten | 3 | 197 | 38,90 W | 38,67 W |
| Als „Bike“ gekennzeichnete Fahrten | 7 | 1.016 | 37,51 W | 37,24 W |

Die automatische Methodenauswahl verwendet für jeden späteren Fall nur bereits abgeschlossene Rücktests. In 182 virtuellen Fällen wählte sie durchgehend den letzten Wert und erreichte wie dieser einen mittleren absoluten Fehler von 39,11 W. Bei den als „Bike“ gekennzeichneten Fahrten lagen die Fehler auf denselben 972 Fällen bei 37,79 W mit Methodenauswahl und 37,76 W mit dem letzten Wert. Die Auswertung liefert keinen Nachweis für einen allgemeinen Vorteil der Trendfortschreibung.

Im Trainingsmanager bleibt die Fortschreibung des letzten Messwerts deshalb der Vergleichsstandard. Die App verwendet eine Trendfortschreibung für ein konkretes Ziel nur, wenn der mittlere absolute Fehler seiner bisherigen Rücktests mindestens fünf Prozent darunter liegt und die bisherigen Bedingungen für eine Prognose erfüllt sind. Fünf Prozent sind eine Auswahlregel der Anwendung. Die Anwendung zeigt Fehler und Prognosemethode an. Die Fehlergrenze ist eine historische Beobachtung ohne Garantie für einen zukünftigen Messwert.

Die Daten sind aufgezeichnete Fahrten mit variierenden Belastungen. Die Auswertung prüft beobachtete 20-Minuten-Werte auf realen Verläufen. Für Aussagen über maximale Leistungsfähigkeit unter standardisierten Bedingungen, andere Sportarten oder die Wirkung einer Trainingsänderung sind eigene Datensätze nötig. Die Prüfung deckt diese Fragen nicht ab. Einzelne Personen können in beiden Gruppen vertreten sein.

Die Browserauswertung begrenzt die Arbeit auf die letzten 60 möglichen Vergleichstage für Rücktests und maximal 60 historische Messtage pro Prognose. Der folgende Offline-Lauf verwendet die vollständigen Reihen für die oben berichteten Ergebnisse.

## Reproduktion

Datei: [activities/train/0000.parquet](https://huggingface.co/datasets/ajto/GoldenCheetah/resolve/refs%2Fconvert%2Fparquet/activities/train/0000.parquet)

SHA-256: `4792e2b6ab0702574a1333f35c353187dffce298ad7586f5022228960aab1d88`

Mit Python und DuckDB sowie Node:

```bash
python3 scripts/extract-goldencheetah-power.py activities.parquet VirtualRide | node scripts/evaluate-performance-forecast.mjs
python3 scripts/extract-goldencheetah-power.py activities.parquet Bike | node scripts/evaluate-performance-forecast.mjs
```
