import { canUseEquipment } from './exerciseEquipment';
import { numericPreset } from './treadmill';
import { estimateWorkoutMinutes } from './workoutSets';

function identifier() {
  return window.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
}

export function newUnit(name, items = []) {
  return { id: identifier(), name, days: [], items };
}

export const splitTemplates = [
  { id: 'upper-lower', label: 'Oberkörper und Unterkörper', units: ['Oberkörper', 'Unterkörper'] },
  { id: 'push-pull', label: 'Drücken und Ziehen', units: ['Drücken', 'Ziehen'] },
  { id: 'custom', label: 'Eigene Einteilung', units: ['Einheit A', 'Einheit B'] }
];

export function newProgram(name, type, items = [], template = 'custom') {
  const split = splitTemplates.find(choice => choice.id === template) ?? splitTemplates.at(-1);
  const units = type === 'split' ? split.units.map(unit => newUnit(unit)) : [newUnit(name, items)];
  return { id: identifier(), name, type, units };
}

export function planItem(exercise) {
  const settings = exercise.startParameters ?? {};
  const preset = (name, min, max) => numericPreset(settings[name], min, max);
  const integerPreset = (name, min, max, fallback) => {
    const value = preset(name, min, max);
    return Number.isInteger(value) ? value : fallback;
  };
  const sets = integerPreset('Sätze', 1, 30, 2);
  const rest = integerPreset('Satzpause (s)', 0, 3600, 60);
  if (['cardio', 'time'].includes(exercise.measurement)) {
    const duration = integerPreset('Dauer (s)', 1, 86400, 30);
    const distance = exercise.measurement === 'cardio' ? preset('Distanz (m)', 0, 1000000) : null;
    return { ...exercise, sets, reps: null, duration, distance, weight: 0, rest };
  }
  return { ...exercise, sets, reps: integerPreset('Wiederholungen', 1, 1000, 8), weight: preset('Zusatzgewicht (kg)', 0, 9999) ?? 0, rest };
}

export function prescriptionErrors(exercise) {
  const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
  const number = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
  const errors = {};
  if (!integer(exercise.sets, 1, 30)) errors.sets = 'Gib 1 bis 30 Sätze ein.';
  if (exercise.duration == null) {
    if (!integer(exercise.reps, 1, 1000)) errors.reps = 'Gib 1 bis 1.000 Wiederholungen ein.';
    if (exercise.distance != null) errors.distance = 'Die Strecke gehört zu einer Übung mit Zeitmessung.';
  } else {
    if (!integer(exercise.duration, 1, 86400) || exercise.reps != null) errors.duration = 'Gib eine Dauer zwischen 1 und 86.400 Sekunden ein.';
    if (exercise.distance != null && !number(exercise.distance, 0, 1000000)) errors.distance = 'Gib eine Strecke zwischen 0 und 1.000.000 Metern ein.';
  }
  if (!number(exercise.weight, 0, 9999)) errors.weight = 'Gib ein Gewicht zwischen 0 und 9.999 Kilogramm ein.';
  if (!integer(exercise.rest, 0, 3600)) errors.rest = 'Gib eine Pause zwischen 0 und 3.600 Sekunden ein.';
  return errors;
}

export function validRecordedRest(seconds) {
  return seconds == null || (Number.isInteger(seconds) && seconds >= 0 && seconds <= 86400);
}

export function validPrescription(exercise) {
  return Object.keys(prescriptionErrors(exercise)).length === 0;
}

export function isProgramReady(program) {
  if (program?.block) {
    const units = program.block.weeks.flatMap(week => week.units);
    return units.some(unit => unit.days.length) &&
      units.every(unit => (!unit.days.length || unit.items.length) && unit.items.every(validPrescription));
  }
  return Boolean(program?.units.length && program.units.every(unit =>
    unit.days.length && unit.items.length && unit.items.every(validPrescription)
  ));
}

const upperMovement = /^(horizontal|vertical|diagonal|incline|elbow|wrist|shoulder|scapula|forearm)-|^grip$/;
const lowerMovement = /^(knee|hip|ankle|foot)-/;

function matchesGoal(exercise, goal) {
  const { movement = '', area = '' } = exercise;
  const pattern = movement ?? '';
  const useBodyArea = !pattern || pattern.startsWith('custom-');
  if (goal === 'Drücken') return /^(horizontal-push|vertical-push|diagonal-push|incline-push|elbow-extend)$/.test(pattern);
  if (goal === 'Ziehen') return /^(horizontal-pull|vertical-pull|elbow-flex)$/.test(pattern);
  if (goal === 'Oberkörper') return upperMovement.test(pattern) || (useBodyArea && /Brust|Schulter|Oberarm|Unterarm|Rücken/.test(area));
  if (goal === 'Unterkörper') return lowerMovement.test(pattern) || (useBodyArea && /Hüft|Gesäß|Oberschenkel|Unterschenkel|Wade/.test(area));
  if (goal === 'Rumpf') return pattern.startsWith('trunk-') || !upperMovement.test(pattern) && !lowerMovement.test(pattern) && /Bauch|Rumpf|Rückenstrecker/.test(area);
  return true;
}

export function suggestionPool(exercises, { goal, equipment }) {
  const available = new Set(Array.isArray(equipment) ? equipment : [equipment]);
  const suitable = exercises.filter(exercise => {
    if (exercise.selectable === false || exercise.equipment === 'Keine Angabe') return false;
    return canUseEquipment(exercise, available) && matchesGoal(exercise, goal);
  });

  // One movement of each kind first, followed by additional choices in catalogue order.
  const seen = new Set();
  const first = [];
  const remaining = [];
  for (const exercise of suitable) {
    const group = exercise.movement || exercise.area || exercise.id;
    if (seen.has(group)) remaining.push(exercise);
    else {
      first.push(exercise);
      seen.add(group);
    }
  }
  return [...first, ...remaining];
}

export function suggestedExercises(exercises, { goal, minutes, equipment }) {
  const selected = [];
  for (const exercise of suggestionPool(exercises, { goal, equipment })) {
    const items = [...selected, exercise].map(planItem);
    if (estimateWorkoutMinutes({ items }) <= minutes) selected.push(exercise);
  }
  return selected;
}

export function weeklyReview(units) {
  return ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'].map((label, index) => {
    const day = (index + 1) % 7;
    const entries = units.filter(unit => unit.days.includes(day)).map(unit => ({
      ...unit, minutes: estimateWorkoutMinutes(unit)
    }));
    return { day, label, units: entries, minutes: entries.reduce((sum, unit) => sum + unit.minutes, 0), overlap: entries.length > 1 };
  });
}
