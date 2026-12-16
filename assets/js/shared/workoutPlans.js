import { filterNames } from './exerciseSearch';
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
  { id: 'custom', label: 'Trainings selbst zusammenstellen', units: [] },
  { id: 'upper-lower', label: 'Oberkörper und Unterkörper', units: ['Oberkörper', 'Unterkörper'] },
  { id: 'push-pull', label: 'Drücken und Ziehen', units: ['Drücken', 'Ziehen'] }
];

export function splitUnits(templateId = 'custom') {
  const template = splitTemplates.find(choice => choice.id === templateId);
  return template?.units.length
    ? template.units.map(area => ({ ...newUnit(area), trainingArea: area }))
    : ['Training 1', 'Training 2'].map(name => ({ ...newUnit(name), trainingArea: 'Ganzkörper' }));
}

export function newProgram(name, type, items = [], units = null) {
  return { id: identifier(), name, type, units: type === 'split' ? units ?? splitUnits() : [newUnit(name, items)] };
}

export function unitTrainingArea(unit, planType) {
  const name = unit?.name;
  if (unit?.trainingArea) return unit.trainingArea;
  return planType === 'split' && splitTemplates.some(template => template.id !== 'custom' && template.units.includes(name))
    ? name : 'Ganzkörper';
}

export function planItem(exercise, goal = 'default') {
  const settings = exercise.startParameters ?? {};
  const missingCatalogueDefault = exercise.prescriptions === null || (exercise.prescriptions && !exercise.prescriptions.default);
  const configured = exercise.prescriptions?.[goal] ?? exercise.prescriptions?.default;
  const preset = (name, min, max) => numericPreset(settings[name], min, max);
  const integerPreset = (name, min, max, fallback) => {
    const value = preset(name, min, max);
    return Number.isInteger(value) ? value : fallback;
  };
  const sets = configured?.sets ?? integerPreset('Sätze', 1, 30, missingCatalogueDefault ? '' : 2);
  const rest = configured?.rest ?? integerPreset('Satzpause (s)', 0, 3600, missingCatalogueDefault ? '' : 60);
  const timed = configured ? configured.duration != null : ['cardio', 'time'].includes(exercise.measurement);
  if (timed) {
    const measurement = exercise.measurement === 'cardio' ? 'cardio' : 'time';
    const duration = configured?.duration ?? integerPreset('Dauer (s)', 1, 86400, missingCatalogueDefault ? '' : 30);
    const distance = measurement === 'cardio' ? preset('Distanz (m)', 0, 1000000) : null;
    return { ...exercise, measurement, sets, reps: null, duration, distance, weight: 0, rest };
  }
  return {
    ...exercise, measurement: null, duration: null, distance: null, sets, rest,
    reps: configured?.reps ?? integerPreset('Wiederholungen', 1, 1000, missingCatalogueDefault ? '' : 8),
    weight: preset('Zusatzgewicht (kg)', 0, 9999) ?? 0,
    lift: configured?.lift ?? null, hold: configured?.hold ?? null, lower: configured?.lower ?? null
  };
}

export function planGoalOptions(exercises) {
  const options = new Map();
  for (const exercise of exercises) {
    for (const [id, preset] of Object.entries(exercise.prescriptions ?? {})) {
      if (id !== 'default' && preset.label && !options.has(id)) options.set(id, preset.label);
    }
  }
  return [...options].sort((a, b) => a[1].localeCompare(b[1], 'de'));
}

export function prescriptionValues(exercise, goal) {
  const { sets, reps, duration, distance, rest, lift, hold, lower, measurement } = planItem(exercise, goal);
  return { sets, reps, duration, distance, rest, lift: lift ?? null, hold: hold ?? null, lower: lower ?? null, measurement };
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
  for (const [phase, label] of [['lift', 'Heben'], ['hold', 'Halten'], ['lower', 'Senken']]) {
    if (exercise[phase] != null && !integer(exercise[phase], 0, 120)) errors[phase] = label + ': Gib 0 bis 120 Sekunden ein.';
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

export function matchesTrainingArea(exercise, goal) {
  const { movement = '', area = '' } = exercise;
  if (!goal || goal === 'Ganzkörper' || filterNames(area).includes(goal)) return true;
  const pattern = movement ?? '';
  const useBodyArea = !pattern || pattern === 'mobility' || pattern === 'balance' || pattern.startsWith('custom-');
  if (goal === 'Drücken') return /^(horizontal-push|vertical-push|diagonal-push|incline-push|elbow-extend)$/.test(pattern);
  if (goal === 'Ziehen') return /^(horizontal-pull|vertical-pull|elbow-flex)$/.test(pattern);
  if (goal === 'Oberkörper') return upperMovement.test(pattern) || (useBodyArea && /Brust|Schulter|Oberarm|Unterarm|Rücken/.test(area));
  if (goal === 'Unterkörper') return lowerMovement.test(pattern) || (useBodyArea && /Hüft|Gesäß|Oberschenkel|Unterschenkel|Wade/.test(area));
  if (goal === 'Rumpf') return pattern.startsWith('trunk-') || !upperMovement.test(pattern) && !lowerMovement.test(pattern) && /Bauch|Rumpf|Rückenstrecker/.test(area);
  return false;
}

export function fitsTrainingUnit(exercise, area, goal) {
  return matchesTrainingArea(exercise, area) && (!goal || Boolean(exercise.prescriptions?.[goal]));
}

export function trainingUnitExerciseScope(exercises, area, goal) {
  const inArea = exercises.filter(exercise => matchesTrainingArea(exercise, area));
  const exact = goal ? inArea.filter(exercise => exercise.prescriptions?.[goal]) : inArea;
  if (exact.length || !goal) return { exercises: exact, usesGeneralPrescriptions: false };
  const general = inArea.filter(exercise => validPrescription(planItem(exercise)));
  return { exercises: general, usesGeneralPrescriptions: general.length > 0 };
}

export function availableTrainingAreas(exercises, goal, current = '') {
  const regions = new Set(exercises.filter(exercise => !goal || exercise.prescriptions?.[goal])
    .flatMap(exercise => filterNames(exercise.area)).filter(area => area !== 'Allgemein' && area !== 'Ganzkörper'));
  const broadAreas = ['Oberkörper', 'Unterkörper', 'Rumpf'].filter(area => exercises.some(exercise => fitsTrainingUnit(exercise, area, goal)));
  for (const area of broadAreas) regions.add(area);
  if (current && current !== 'Ganzkörper') regions.add(current);
  return [...regions].sort((a, b) => a.localeCompare(b, 'de'));
}

export function suggestionPool(exercises, { goal, equipment, prescriptionGoal }) {
  const available = new Set(Array.isArray(equipment) ? equipment : [equipment]);
  const suitable = exercises.filter(exercise => {
    if (exercise.selectable === false || exercise.equipment === 'Keine Angabe') return false;
    return canUseEquipment(exercise, available) && fitsTrainingUnit(exercise, goal, prescriptionGoal);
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

export function suggestedExercises(exercises, { goal, minutes, equipment, prescriptionGoal }) {
  const selected = [];
  for (const exercise of suggestionPool(exercises, { goal, equipment, prescriptionGoal })) {
    const items = [...selected, exercise].map(candidate => planItem(candidate, prescriptionGoal));
    if (items.every(validPrescription) && estimateWorkoutMinutes({ items }) <= minutes) selected.push(exercise);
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
