import { canUseEquipment } from './exerciseEquipment';
import { planItem } from './workoutPlans';
import { estimateWorkoutMinutes } from './workoutSets';

export const beginnerGoals = [
  { id: 'activity', label: 'Mich regelmäßig bewegen', focus: 'activity' },
  { id: 'weight', label: 'Mich mehr bewegen und mein Gewicht im Blick behalten', focus: 'activity' },
  { id: 'mobility', label: 'Mich leichter bewegen können', focus: 'mobility' },
  { id: 'stretch', label: 'Mich regelmäßig dehnen', focus: 'stretch' },
  { id: 'strength', label: 'Kraft für den Alltag aufbauen', focus: 'strength' },
  { id: 'endurance', label: 'Bei Bewegung länger durchhalten', focus: 'endurance' },
  { id: 'custom', label: 'Ein eigenes Ziel verfolgen' }
];

export function guideFocus(settings) {
  return beginnerGoals.find(option => option.id === settings?.goal)?.focus ?? settings?.focus;
}

export function guideGoalName(settings) {
  return settings?.goal === 'custom' ? settings.objective : beginnerGoals.find(option => option.id === settings?.goal)?.label;
}

export function exerciseFitsGuide(exercise, settings) {
  const focus = guideFocus(settings);
  const styles = exercise.style?.split(', ') ?? [];
  if (focus === 'stretch') return styles.some(style => ['Dehnung', 'Dehnen'].includes(style)) && Boolean(exercise.description?.trim());
  if (focus === 'activity') return ['endurance', 'mobility'].includes(exercise.beginnerGoal);
  return Boolean(focus) && exercise.beginnerGoal === focus;
}

export function matchesGuideResult(entry, settings) {
  return Boolean(settings?.goal) && entry.guided && entry.guidanceGoal === settings.goal
    && (settings.goal !== 'custom' || entry.guidanceObjective === settings.objective && entry.guidanceFocus === settings.focus);
}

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
  const name = guideGoalName(guidance) || 'Begleitetes Training';
  const unit = { name, items: [] };
  const returning = guidance.experience === 'returning';
  const focus = previous?.feedbackExercise;
  const ordered = previous?.feedback === 'unsure' && focus
    ? [...catalog.filter(exercise => exercise.id === focus), ...catalog.filter(exercise => exercise.id !== focus)]
    : catalog;
  const prepared = ordered.filter(exercise => exerciseFitsGuide(exercise, guidance)
    && availableForGuide(exercise, guidance.equipment, guidance.place) && guidance.choices?.[exercise.id] !== 'skip')
    .map(exercise => ({ exercise, replacement: catalogueReplacement(catalog, guidance, exercise, guidance.choices?.[exercise.id]) }));
  const seenPatterns = new Set();
  const firstOptions = [];
  const repeatedOptions = [];
  for (const option of prepared) {
    const pattern = option.replacement.movement;
    const queue = guideFocus(guidance) === 'strength' && pattern && seenPatterns.has(pattern)
      ? repeatedOptions : firstOptions;
    queue.push(option);
    if (pattern) seenPatterns.add(pattern);
  }
  for (const { exercise, replacement } of [...firstOptions, ...repeatedOptions]) {
    if (unit.items.some(item => item.id === replacement.id)) continue;
    const item = planItem(replacement);
    item.originalExercise = exercise.id;
    if (replacement.movementLabel) {
      item.trainingPurpose = 'Du übst dieses Bewegungsmuster · ' + replacement.movementLabel;
    } else if (replacement.measurement === 'cardio') {
      item.trainingPurpose = 'Hier sammelst du Bewegungszeit in einer Übung, die zu deiner verfügbaren Ausrüstung passt.';
    }
    item.sets = 1;
    const reduce = nextPractice(previous) === 'shorter' && (!focus || focus === exercise.id);
    const prior = previous?.items?.find(candidate => candidate.id === item.id);
    if (item.reps !== null) {
      const baseline = prior?.reps ?? (returning ? 6 : 5);
      item.reps = reduce ? Math.max(1, baseline - 2) : baseline + (increaseExercise === item.id ? 1 : 0);
    } else {
      const baseline = prior?.duration ?? (guideFocus(guidance) === 'endurance' || item.measurement === 'cardio' ? (returning ? 150 : 120) : 30);
      item.duration = reduce ? Math.max(5, Math.floor(baseline / 2)) : baseline + (increaseExercise === item.id ? 10 : 0);
    }
    if (estimateWorkoutMinutes({ items: [...unit.items, item] }) <= guidance.minutes) unit.items.push(item);
  }
  return unit;
}

function catalogueReplacement(catalog, guidance, exercise, replacementId) {
  return catalog.find(candidate => candidate.id === replacementId && availableForGuide(candidate, guidance.equipment, guidance.place) &&
    (exerciseFitsGuide(candidate, guidance) || candidate.name === exercise.easierVariant)) ?? exercise;
}

export function nextPractice(entry, before) {
  if (!entry) return '';
  if (entry.feedback === 'unsure') return 'practice';
  if (entry.feedback === 'hard' || entry.incomplete) return 'shorter';
  if (entry.guidanceGoal && before?.guidanceGoal === entry.guidanceGoal && !before.incomplete
      && entry.feedback === 'good' && before.feedback === 'good' && prescription(entry) === prescription(before)) return 'build';
  return 'repeat';
}
