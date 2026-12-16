import { localTrainingDate, occurrenceStatus } from './trainingBlocks';
import { fitnessEvidence, goalAnalysis, goalMetric } from './performanceAnalysis';
import { deviceMeasurementLabels } from './deviceMeasurements';
import { estimateWorkoutMinutes } from './workoutSets';

const doseLabels = [
  ['sets', 'Sätze'], ['reps', 'Wiederholungen'], ['duration', 'Sekunden'],
  ['rest', 'Pause (s)'], ['weight', 'Gewicht (kg)'], ['lift', 'Heben (s)'],
  ['hold', 'Halten (s)'], ['lower', 'Senken (s)']
];

export function comparePlannedWeeks(before, after) {
  const weeklyMinutes = units => units.reduce((total, unit) => total + unit.days.length * estimateWorkoutMinutes(unit), 0);
  const changes = [];
  for (const unit of after) {
    const prior = before.find(entry => entry.id === unit.id);
    if (!prior) {
      changes.push(unit.name + ': neu in dieser Woche');
      continue;
    }
    const sameDays = prior.days.length === unit.days.length && prior.days.every(day => unit.days.includes(day));
    if (!sameDays) changes.push(unit.name + (unit.days.length ? ': andere Trainingstage' : ': in dieser Woche ohne Termin'));
    for (const item of unit.items) {
      const earlier = prior.items.find(entry => entry.id === item.id);
      if (!earlier) {
        changes.push(unit.name + ': ' + item.name + ' hinzugefügt');
        continue;
      }
      if (JSON.stringify(Object.entries(earlier.deviceTargets ?? {}).sort()) !== JSON.stringify(Object.entries(item.deviceTargets ?? {}).sort())) {
        const previousSettings = deviceMeasurementLabels(earlier, earlier.deviceTargets).join(' · ');
        const nextSettings = deviceMeasurementLabels(item, item.deviceTargets).join(' · ');
        changes.push(item.name + ' · Geräteeinstellungen geändert' +
          (previousSettings || nextSettings ? ' · ' + (previousSettings || 'ohne Vorgabe') + ' → ' + (nextSettings || 'ohne Vorgabe') : ''));
      }
      for (const [field, label] of doseLabels) {
        if ((earlier[field] ?? null) === (item[field] ?? null)) continue;
        changes.push(item.name + ': ' + label + ' ' + (earlier[field] ?? '–') + ' → ' + (item[field] ?? '–'));
      }
    }
    for (const item of prior.items.filter(entry => !unit.items.some(next => next.id === entry.id))) {
      changes.push(unit.name + ': ' + item.name + ' entfernt');
    }
  }
  for (const unit of before.filter(entry => !after.some(next => next.id === entry.id))) changes.push(unit.name + ': entfernt');
  return { changes, oldMinutes: weeklyMinutes(before), newMinutes: weeklyMinutes(after) };
}

export function planReviewStep({ plan, entries, schedule, goals, now }) {
  const latest = entries.find(entry => entry.programId === plan.id);
  if (latest?.feedback === 'stopped') return {
    kind: 'stopped', title: 'Wegen Beschwerden beendet',
    reason: 'Deine bisherigen Angaben sind gespeichert. Die ausgefallenen Übungen werden dir hier nicht zum Nachholen vorgeschlagen.'
  };
  if (latest?.incomplete) return {
    kind: 'partial', title: 'Letztes Training teilweise erfasst',
    reason: 'Prüfe im Protokoll, was du absolviert hast und was offen blieb, bevor du Vorgaben änderst.'
  };
  const today = localTrainingDate(now);
  const missed = schedule.filter(entry => occurrenceStatus(entry, today) === 'missed');
  if (missed.length) return {
    kind: 'missing', title: 'Vergangene Termine prüfen',
    reason: 'Für ' + missed.length + (missed.length === 1 ? ' vergangenen Termin ist' : ' vergangene Termine ist') +
      ' kein Ergebnis gespeichert. Prüfe, ob die Tage zu deinem Alltag passen oder ob ein Eintrag fehlt.'
  };
  if (!latest) return {
    kind: 'start', title: 'Dein erstes Training vorbereiten',
    reason: 'Öffne den Kalender, um zu sehen, wann du trainierst. Nach dem Training hältst du fest, welche Übungen du gemacht hast.'
  };
  if (!goals.length) return {
    kind: 'choose', title: 'Woran willst du eine Veränderung erkennen?',
    reason: 'Dein Protokoll zeigt, was du trainiert hast. Eine passende, wiederholbare Messung hilft dir, deinen Fortschritt zu prüfen.'
  };
  return { kind: 'measure', measurements: goals.map(goal => reviewMeasurement(goal, entries, now)) };
}

function reviewMeasurement(goal, entries, now) {
  const identity = { goalId: goal.id, goalName: goal.name };
  const result = goalAnalysis(goal, { now, history: entries });
  const evidence = fitnessEvidence(goal, result.points, now);
  if (evidence.status === 'interrupted') return {
    ...identity, title: 'Messung gesundheitlich unterbrochen',
    reason: 'Sieh im Protokoll nach, welche Angaben du festgehalten hast. Aus diesem Versuch ergibt sich kein neuer Zielbefund.'
  };
  if (evidence.targetReached === true) return {
    ...identity, title: 'Zielwert bei der letzten gültigen Messung erreicht',
    reason: 'Erfasst: ' + evidence.point.value.toLocaleString('de-DE') + ' ' + goalMetric(goal).unit +
      '. Öffne die Messung, um das Datum und die Bedingungen zu prüfen.'
  };
  if (evidence.status === 'expired') return {
    ...identity, title: 'Die Messung liegt außerhalb deines gewählten Zeitraums',
    reason: 'Du kannst den früheren Wert und seine Bedingungen weiterhin im Vergleich ansehen.'
  };
  if (result.comparisonMissing.length) return {
    ...identity, title: 'Messbedingungen ergänzen',
    reason: 'Für einen Vergleich fehlen bei deiner letzten Messung diese Angaben. ' + result.comparisonMissing.join(', ') + '.'
  };
  if (result.trend === 'waiting' || result.trend === 'context') return {
    ...identity,
    title: result.points.length ? 'Vergleich vorbereiten' : 'Messwerte für dein Ziel prüfen',
    reason: result.trend === 'context' ? 'Es liegen Messungen vor. Prüfe ihre Vergleichsbedingungen und ab welcher Änderung der Unterschied für dein Ziel eine Rolle spielt.'
      : 'Für eine Trendaussage gibt es noch zu wenige vergleichbare Werte. Öffne dein Messziel und prüfe, welche Angaben fehlen.'
  };
  if (result.effortIncrease || result.reservesDecline) return {
    ...identity, title: result.effortIncrease ? 'Ähnliche Leistung bei höherer gemeldeter Anstrengung' : 'Weniger Wiederholungen in Reserve bei ähnlicher Leistung',
    reason: 'Sieh im Vergleich nach, was sich bei Trainingsumfang, Erholung und Messbedingungen verändert hat. Prüfe diese Angaben, bevor du die Vorgaben erhöhst.'
  };
  const descriptions = {
    stable: ['Bisher im üblichen Schwankungsbereich', 'Deine vergleichbaren Messwerte liegen im bisherigen Bereich. Prüfe im Wochenverlauf zuerst, ob du regelmäßig nach dem Plan trainiert hast.'],
    improving: ['Die Messung entwickelt sich in Zielrichtung', 'Die Messwerte haben sich über die Vergleichsgrenze hinaus in Zielrichtung verändert. Öffne die Messreihe, um den Befund und die Bedingungen zu prüfen.'],
    declining: ['Die Messung entwickelt sich entgegen der Zielrichtung', 'Die Messwerte haben sich über die Vergleichsgrenze hinaus verändert. Sieh dir Trainingsumfang, Anstrengung und Messbedingungen im selben Zeitraum an, bevor du den Plan änderst.']
  };
  const [title, reason] = descriptions[result.trend];
  return { ...identity, title, reason };
}
