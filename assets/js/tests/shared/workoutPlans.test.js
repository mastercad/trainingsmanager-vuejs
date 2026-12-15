import { estimateWorkoutMinutes } from '../../shared/workoutSets';
import { planItem, suggestedExercises, validPrescription } from '../../shared/workoutPlans';

const catalogue = [
  { id: 'legs', movement: 'knee-dominant', area: 'Vorderer Oberschenkel', requiredEquipment: [], equipment: 'Ohne Geräte' },
  { id: 'press', movement: 'horizontal-push', area: 'Brust, Oberarmstrecker', requiredEquipment: [], equipment: 'Ohne Geräte' },
  { id: 'row', movement: 'horizontal-pull', area: 'Breiter Rücken', requiredEquipment: ['Kurzhantel', 'Flachbank'], equipment: 'Flachbank, Kurzhantel' },
  { id: 'draft', movement: 'horizontal-pull', area: 'Rücken', requiredEquipment: [], equipment: 'Ohne Geräte', selectable: false }
];

test('guidance matches multiple anatomical groups and requires every listed device', () => {
  expect(suggestedExercises(catalogue, { goal: 'Oberkörper', minutes: 10, equipment: ['Kurzhantel'] }).map(e => e.id)).toEqual(['press']);
  expect(suggestedExercises(catalogue, { goal: 'Ziehen', minutes: 10, equipment: ['Kurzhantel', 'Flachbank'] }).map(e => e.id)).toEqual(['row']);
  expect(suggestedExercises(catalogue, { goal: 'Unterkörper', minutes: 10, equipment: [] }).map(e => e.id)).toEqual(['legs']);
});

test('counts planned sets and rest toward the time limit', () => {
  const options = Array.from({ length: 10 }, (_, index) => ({ ...catalogue[0], id: String(index) }));
  const items = suggestedExercises(options, { goal: 'Unterkörper', minutes: 10, equipment: [] }).map(planItem);
  expect(items.length).toBeGreaterThan(1);
  expect(items.length).toBeLessThan(options.length);
  expect(estimateWorkoutMinutes({ items })).toBeLessThanOrEqual(10);
});

test('creates a duration-based prescription without fabricating repetitions for a timed exercise', () => {
  const item = planItem({ id: 'bike', name: 'Air-Bike-Intervalle', measurement: 'cardio' });
  expect(item).toMatchObject({ duration: 30, distance: null, reps: null, weight: 0 });
  expect(validPrescription(item)).toBe(true);
  expect(validPrescription({ ...item, duration: 0 })).toBe(false);
  expect(validPrescription({ ...item, distance: -1 })).toBe(false);
  expect(validPrescription({ ...item, reps: 8 })).toBe(false);
});

test('estimates the change of exercise even when there is no configured rest', () => {
  const first = { id: 'a', sets: 1, duration: 30, rest: 0 };
  const second = { id: 'b', sets: 1, duration: 30, rest: 0 };
  expect(estimateWorkoutMinutes({ items: [first, second] })).toBe(2);
});
