import { canUseEquipment } from './exerciseEquipment';

export const muscleLevels = {
  primary: 'Hauptsächlich beansprucht',
  assisting: 'Mitarbeitend',
  stabilizing: 'Stabilisierend'
};

export function catalogueMovementOptions(profiles) {
  const options = new Map();
  for (const profile of profiles) {
    if (profile?.movement && !options.has(profile.movement)) {
      options.set(profile.movement, { value: profile.movement, label: profile.movementLabel || profile.movement });
    }
  }
  return [...options.values()].sort((a, b) => a.label.localeCompare(b.label, 'de'));
}

function requiredEquipment(profile) {
  if (!profile || profile.equipment === 'Keine Angabe') return null;
  if (profile.requiredEquipment) return profile.requiredEquipment;
  if (profile.equipment === 'Ohne Geräte') return [];
  return profile.equipment?.split(', ') ?? null;
}

export function opposingExerciseSuggestions(pair, items, profiles) {
  if (pair.first === pair.second) return [];
  const movement = pair.first < pair.second ? pair.firstMovement : pair.secondMovement;
  const planned = new Set(items.map(item => item.id));
  const available = new Set(items.flatMap(item => requiredEquipment(profiles[item.id]) ?? []));
  return Object.values(profiles).filter(exercise => {
    return exercise.selectable !== false && exercise.movement === movement && !planned.has(exercise.id)
      && exercise.equipment !== 'Keine Angabe' && canUseEquipment(exercise, available);
  }).slice(0, 3);
}

export function summarizeMuscleLoad(items, profiles) {
  const muscles = new Map();
  const totals = new Map();
  const movementExercises = new Map();
  const pairs = new Map();
  const otherActivities = [];
  const unknown = [];
  const unknownMovements = [];

  for (const item of items) {
    const profile = profiles[item.id];
    if (profile?.movement === 'mobility' || profile?.measurement === 'cardio' || profile?.style?.split(', ').includes('Atmung')) {
      otherActivities.push(item.name);
      continue;
    }
    if (!profile?.movement) unknownMovements.push(item.name);
    if (!profile?.muscles?.length && profile?.movement !== 'mobility') unknown.push(item.name);
    if (!Number.isInteger(item.sets) || item.sets < 1 || item.sets > 30) continue;

    const pair = profile?.movementPair;
    if (pair) pairs.set(pair.first, [pair.first, pair.second, pair.label, pair.firstLabel, pair.secondLabel]);
    if (profile?.movement) {
      totals.set(profile.movement, (totals.get(profile.movement) || 0) + item.sets);
      movementExercises.set(profile.movement, [...(movementExercises.get(profile.movement) ?? []), item.name]);
    }
    for (const muscle of profile?.muscles ?? []) {
      if (muscle.level !== 'primary') continue;
      const load = muscles.get(muscle.id) || { name: muscle.name, sets: 0, exercises: new Map() };
      if (load.exercises.has(item.id)) continue;
      load.sets += item.sets;
      load.exercises.set(item.id, item.name);
      muscles.set(muscle.id, load);
    }
  }

  return {
    overlap: [...muscles.values()].filter(load => load.exercises.size > 1)
      .map(load => ({ ...load, exercises: [...load.exercises.values()] }))
      .sort((a, b) => b.sets - a.sets),
    movementDistribution: catalogueMovementOptions(Object.values(profiles)).filter(({ value }) => totals.has(value)).map(({ value, label }) => ({
      value, label, sets: totals.get(value), exercises: movementExercises.get(value)
    })),
    balance: [...pairs.values()]
      .map(([a, b, label, firstLabel, secondLabel]) => ({
        key: a, label, firstLabel, secondLabel, firstMovement: a, secondMovement: b, first: totals.get(a) || 0, second: totals.get(b) || 0,
        firstExercises: movementExercises.get(a) ?? [], secondExercises: movementExercises.get(b) ?? []
      })),
    unknown: [...new Set(unknown)],
    unknownMovements: [...new Set(unknownMovements)],
    otherActivities: [...new Set(otherActivities)]
  };
}
