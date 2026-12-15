import { beginnerSession, easierExercise } from '../../shared/beginnerGuidance';
import { matchesExerciseGoal } from '../../shared/exerciseSearch';
const walk = { id: 'walk', name: 'Gehen auf ebener Strecke', beginnerGoal: 'endurance', measurement: 'cardio', requiredEquipment: [] };
const treadmill = { id: 'tread', name: 'Gehen am Laufband', beginnerGoal: 'endurance', measurement: 'cardio', requiredEquipment: ['Laufband'] };
const wall = { id: 'wall', name: 'Wandliegestütz', setupPosition: 'standing', beginnerGoal: 'strength', requiredEquipment: [] };
it('keeps indoor equipment out of an outdoor recommendation even if previously selected', () => {
  expect(beginnerSession([treadmill, walk], { goal: 'endurance', minutes: 15, place: 'outdoors', equipment: ['Laufband'] }).items.map(item => item.id)).toEqual(['walk']);
});
it('only offers an available, published easier alternative that is not already in the session', () => {
  const exercise = { id: 'push', easierVariant: wall.name };
  expect(easierExercise(exercise, [wall], [], [exercise])).toEqual(wall);
  expect(easierExercise(exercise, [wall], [], [exercise, wall])).toBeUndefined();
  expect(easierExercise(exercise, [{ ...wall, requiredEquipment: ['Bank'] }], [], [exercise])).toBeUndefined();
  expect(easierExercise(exercise, [{ ...wall, selectable: false }], [], [exercise])).toBeUndefined();
});
it('supports explicit needs without guessing that unclassified exercises are standing', () => {
  expect(matchesExerciseGoal(wall, 'standing')).toBe(true);
  expect(matchesExerciseGoal({ name: 'Beckenheben' }, 'standing')).toBe(false);
  expect(matchesExerciseGoal({ ...wall, easierVariant: 'Eine Variante' }, 'easier')).toBe(true);
});

it('expresses the dose in everyday language and shows when it applies to each side', () => {
  const { beginnerMeasure, exercisePosition } = require('../../shared/exercisePresentation');
  expect(beginnerMeasure({ name: 'Gehen auf ebener Strecke', duration: 90 })).toBe('1 Minute 30 Sekunden');
  expect(beginnerMeasure({ name: '90-90-Hüftwechsel', targetPerSide: true, reps: 5 })).toBe('5 Wiederholungen pro Seite');
  expect(exercisePosition({ name: 'Beckenheben', setupPosition: 'floor' }).floor).toBe(true);
});

it('accepts one interchangeable machine while still requiring separate accessories', () => {
  const { canUseEquipment } = require('../../shared/exerciseEquipment');
  const exercise = { requiredEquipment: ['Griff'], alternativeEquipment: ['Rudermaschine', 'Kombigerät'] };
  expect(canUseEquipment(exercise, ['Rudermaschine', 'Griff'])).toBe(true);
  expect(canUseEquipment(exercise, ['Kombigerät', 'Griff'])).toBe(true);
  expect(canUseEquipment(exercise, ['Rudermaschine'])).toBe(false);
  expect(canUseEquipment(exercise, ['Griff'])).toBe(false);
});

it('filters replacements by the reason and never suggests an unclassified exercise for standing or seated training', () => {
  const { fitsReplacementReason } = require('../../shared/beginnerGuidance');
  expect(fitsReplacementReason({ setupPosition: 'standing', requiredEquipment: [] }, 'no-floor')).toBe(true);
  expect(fitsReplacementReason({ requiredEquipment: [] }, 'no-floor')).toBe(false);
  expect(fitsReplacementReason({ setupPosition: 'floor', requiredEquipment: [] }, 'no-floor')).toBe(false);
  expect(fitsReplacementReason({ requiredEquipment: ['Bank'] }, 'equipment')).toBe(false);
  expect(fitsReplacementReason({ requiredEquipment: [] }, 'equipment')).toBe(true);
  expect(fitsReplacementReason({}, 'difficulty')).toBe(false);
});
