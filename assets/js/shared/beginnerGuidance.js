import { canUseEquipment } from './exerciseEquipment';
import { planItem } from './workoutPlans';
import { estimateWorkoutMinutes } from './workoutSets';

export const beginnerGoals = [
  { id: 'strength', label: 'Kraft für den Alltag aufbauen' },
  { id: 'endurance', label: 'Bei Bewegung länger durchhalten' },
  { id: 'mobility', label: 'Mich leichter bewegen können' }
];

function prescription(entry) {
  return JSON.stringify(entry.items.map(item => [item.id, item.sets, item.reps, item.duration ?? null]));
}

export function availableForGuide(exercise, equipment, place) {
  return exercise.selectable !== false && Array.isArray(exercise.requiredEquipment)
    && canUseEquipment(exercise, place === 'outdoors' ? [] : equipment);
}

export function easierExercise(exercise, catalogue, equipment, items, place) {
  return catalogue.find(candidate => candidate.name === exercise.easierVariant &&
    !items.some(item => item.id === candidate.id) && availableForGuide(candidate, equipment, place));
}

export function fitsReplacementReason(candidate, reason) {
  if (reason === 'equipment') return canUseEquipment(candidate, []);
  if (reason === 'no-floor') return ['standing', 'seated'].includes(candidate.setupPosition);
  if (reason === 'difficulty') return false;
  return true;
}

export function beginnerSession(catalog, guidance, previous, increaseExercise) {
  const name = beginnerGoals.find(goal => goal.id === guidance.goal)?.label || 'Begleitetes Training';
  const unit = { name, items: [] };
  const returning = guidance.experience === 'returning';
  const focus = previous?.feedbackExercise;
  const ordered = previous?.feedback === 'unsure' && focus
    ? [...catalog.filter(exercise => exercise.id === focus), ...catalog.filter(exercise => exercise.id !== focus)]
    : catalog;
  for (const exercise of ordered) {
    if (exercise.beginnerGoal !== guidance.goal || !availableForGuide(exercise, guidance.equipment, guidance.place)) continue;
    const replacementId = guidance.choices?.[exercise.id];
    if (replacementId === 'skip') continue;
    const replacement = catalogueReplacement(catalog, guidance, exercise, replacementId);
    if (unit.items.some(item => item.id === replacement.id)) continue;
    const item = planItem(replacement);
    item.originalExercise = exercise.id;
    item.sets = 1;
    const reduce = nextPractice(previous) === 'shorter' && (!focus || focus === exercise.id);
    const prior = previous?.items?.find(candidate => candidate.id === item.id);
    if (item.reps !== null) {
      const baseline = prior?.reps ?? (returning ? 6 : 5);
      item.reps = reduce ? Math.max(1, baseline - 2) : baseline + (increaseExercise === item.id ? 1 : 0);
    } else {
      const baseline = prior?.duration ?? (guidance.goal === 'endurance' ? (returning ? 150 : 120) : 30);
      item.duration = reduce ? Math.max(5, Math.floor(baseline / 2)) : baseline + (increaseExercise === item.id ? 10 : 0);
    }
    if (estimateWorkoutMinutes({ items: [...unit.items, item] }) <= guidance.minutes) unit.items.push(item);
  }
  return unit;
}

function catalogueReplacement(catalog, guidance, exercise, replacementId) {
  return catalog.find(candidate => candidate.id === replacementId && availableForGuide(candidate, guidance.equipment, guidance.place) &&
    (candidate.beginnerGoal === exercise.beginnerGoal || candidate.name === exercise.easierVariant)) ?? exercise;
}

export function nextPractice(entry, before) {
  if (!entry) return '';
  if (entry.feedback === 'unsure') return 'practice';
  if (entry.feedback === 'hard' || entry.incomplete) return 'shorter';
  if (entry.guidanceGoal && before?.guidanceGoal === entry.guidanceGoal && !before.incomplete
      && entry.feedback === 'good' && before.feedback === 'good' && prescription(entry) === prescription(before)) return 'build';
  return 'repeat';
}
