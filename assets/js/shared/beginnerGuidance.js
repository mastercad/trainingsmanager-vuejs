import { canUseEquipment } from './exerciseEquipment';
import { planItem } from './workoutPlans';
import { estimateWorkoutMinutes } from './workoutSets';

export const beginnerGoals = [
  { id: 'activity', label: 'Mich regelmäßig bewegen', focus: 'activity' },
  { id: 'weight', label: 'Mich mehr bewegen und mein Gewicht im Blick behalten', focus: 'activity' },
  { id: 'weight-loss', label: 'Körpergewicht reduzieren', focus: 'weight-loss' },
  { id: 'weight-gain', label: 'Körpergewicht zulegen', focus: 'weight-gain' },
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
  if (focus === 'weight-loss') return exercise.measurement === 'cardio' && Boolean(exercise.prescriptions?.[focus]);
  if (focus === 'weight-gain') return Boolean(exercise.prescriptions?.[focus]);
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
  if (!exercise?.easierVariant?.trim()) return undefined;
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
  const base = startingSession(catalog, guidance, previous, increaseExercise);
  const choices = guidance.choices ?? {};
  const items = base.items.slice();
  for (const [index, original] of base.items.entries()) {
    const choice = choices[original.originalExercise];
    if (choice === 'skip') {
      items[index] = null;
    } else if (choice) {
      const exercise = catalog.find(entry => entry.id === original.id);
      const replacement = catalogueReplacement(catalog, guidance, exercise, choice);
      const sameExercise = replacement.id === original.id;
      const duplicate = items.some(item => item?.id === replacement.id);
      if (sameExercise || duplicate) continue;
      const picked = startingSession([replacement], guidance, previous, increaseExercise, true).items[0];
      if (!picked) continue;
      const updated = items.map((item, position) => position === index ? picked : item).filter(Boolean);
      if (estimateWorkoutMinutes({ items: updated }) <= guidance.minutes) {
        items[index] = { ...picked, originalExercise: original.originalExercise };
      }
    }
  }
  return { ...base, items: items.filter(Boolean) };
}

function startingSession(catalog, guidance, previous, increaseExercise, eligibleReplacement = false) {
  const name = guideGoalName(guidance) || 'Begleitetes Training';
  const unit = { name, items: [] };
  const returning = guidance.experience === 'returning';
  const focus = previous?.feedbackExercise;
  const goal = guideFocus(guidance);
  const availableSeconds = guidance.minutes * 60;
  const ordered = [...catalog].sort((a, b) => {
    if (previous?.feedback === 'unsure' && focus) return Number(b.id === focus) - Number(a.id === focus);
    if (guidance.goal === 'weight') return Number(b.measurement === 'cardio') - Number(a.measurement === 'cardio');
    return 0;
  });
  const prepared = ordered.filter(exercise => (eligibleReplacement || exerciseFitsGuide(exercise, guidance))
    && availableForGuide(exercise, guidance.equipment, guidance.place));
  const seenPatterns = new Set();
  const firstOptions = [];
  const repeatedOptions = [];
  for (const option of prepared) {
    const pattern = option.movement;
    const queue = guideFocus(guidance) === 'strength' && pattern && seenPatterns.has(pattern)
      ? repeatedOptions : firstOptions;
    queue.push(option);
    if (pattern) seenPatterns.add(pattern);
  }
  for (const replacement of [...firstOptions, ...repeatedOptions]) {
    if (unit.items.some(item => item.id === replacement.id)) continue;
    const presetGoal = goal === 'strength' && !returning && replacement.prescriptions?.technique ? 'technique' : goal;
    const configured = replacement.prescriptions?.[presetGoal] ?? (eligibleReplacement ? replacement.prescriptions?.default : null);
    if ('prescriptions' in replacement && !configured) continue;

    const item = planItem(replacement, presetGoal);
    item.originalExercise = replacement.id;
    if (goal === 'weight-loss') {
      item.trainingPurpose = 'Mit dieser Ausdauerübung sammelst du Bewegungszeit. Ob sich dein Gewicht verändert, siehst du an wiederholten Gewichtsmessungen.';
    } else if (goal === 'weight-gain') {
      item.trainingPurpose = 'Diese Kraftübung trägt zum Muskelaufbau bei. Dein Gewicht beobachtest du getrennt von den Trainingseinträgen.';
    } else if (replacement.movementLabel) {
      item.trainingPurpose = 'Du übst dieses Bewegungsmuster · ' + replacement.movementLabel;
    } else if (replacement.measurement === 'cardio') {
      item.trainingPurpose = 'Mit diesem Durchgang sammelst du Bewegungszeit für dein Ausdauerziel. Die geplante Zeit ist ein Richtwert.';
    }
    if (!configured) item.sets = 1;
    const reduce = nextPractice(previous) === 'shorter' && (!focus || focus === replacement.id);
    const prior = previous?.items?.find(candidate => candidate.id === item.id);
    if (item.reps !== null) {
      const baseline = prior?.reps ?? (configured ? item.reps : returning ? 6 : 5);
      item.reps = reduce ? Math.max(1, baseline - 2) : baseline + (increaseExercise === item.id ? 1 : 0);
    } else {
      const minimum = configured?.minimumDuration;
      const available = availableSeconds - (unit.items.length ? estimateWorkoutMinutes(unit) * 60 + 15 : 0);
      if (minimum && available < minimum) continue;
      const baseline = prior?.duration ?? (minimum
        ? Math.min(returning ? item.duration : minimum, available)
        : Math.min(item.duration, availableSeconds));
      item.duration = reduce
        ? Math.max(minimum ?? 5, Math.floor(baseline / 2))
        : baseline + (increaseExercise === item.id ? 10 : 0);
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
  if (entry.feedback === 'stopped') return '';
  if (entry.feedback === 'unsure') return 'practice';
  if (entry.feedback === 'hard' || entry.incomplete) return 'shorter';
  if (entry.guidanceGoal && before?.guidanceGoal === entry.guidanceGoal && !before.incomplete
      && entry.feedback === 'good' && before.feedback === 'good' && prescription(entry) === prescription(before)) return 'build';
  return 'repeat';
}
