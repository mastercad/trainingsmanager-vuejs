import { canUseEquipment } from './exerciseEquipment';

export const muscleLevels = {
  primary: 'Hauptsächlich beansprucht',
  assisting: 'Mitarbeitend',
  stabilizing: 'Stabilisierend'
};

const movements = [
  ['horizontal-push', 'horizontal-pull', 'Horizontales Drücken und Ziehen', 'Drücken', 'Ziehen'],
  ['vertical-push', 'vertical-pull', 'Vertikales Drücken und Ziehen', 'Drücken', 'Ziehen'],
  ['knee-dominant', 'hip-dominant', 'Knie- und hüftbetonte Übungen', 'Kniebetont', 'Hüftbetont'],
  ['elbow-flex', 'elbow-extend', 'Ellenbogen beugen und strecken', 'Beugen', 'Strecken'],
  ['wrist-flex', 'wrist-extend', 'Handgelenk beugen und strecken', 'Beugen', 'Strecken'],
  ['shoulder-external', 'shoulder-internal', 'Schulter nach außen und innen drehen', 'Außenrotation', 'Innenrotation'],
  ['hip-abduction', 'hip-adduction', 'Bein abspreizen und heranführen', 'Abspreizen', 'Heranführen'],
  ['ankle-plantar', 'ankle-dorsal', 'Fuß senken und heben', 'Senken', 'Heben'],
  ['ankle-evert', 'ankle-invert', 'Fuß nach außen und innen führen', 'Nach außen', 'Nach innen']
];

export const movementOptions = [
  ...movements.flatMap(([first, second, label, firstLabel, secondLabel]) => [
    { value: first, label: label + ' · ' + firstLabel },
    { value: second, label: label + ' · ' + secondLabel }
  ]),
  { value: 'mobility', label: 'Mobilität oder Dehnung ohne Kraftwertung' }
];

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
    balance: movements.filter(([a, b]) => totals.has(a) || totals.has(b))
      .map(([a, b, label, firstLabel, secondLabel]) => ({
        key: a, label, firstLabel, secondLabel, firstMovement: a, secondMovement: b, first: totals.get(a) || 0, second: totals.get(b) || 0,
        firstExercises: movementExercises.get(a) ?? [], secondExercises: movementExercises.get(b) ?? []
      })),
    unknown: [...new Set(unknown)],
    unknownMovements: [...new Set(unknownMovements)],
    otherActivities: [...new Set(otherActivities)]
  };
}
