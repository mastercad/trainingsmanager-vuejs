import { defaultsForSet, targetDuration } from '../../shared/workoutSets';

it('uses both sides for the clock and preserves the actual duration of a previous round', () => {
  const exercise = { id: 'catalog-12', duration: 30, targetPerSide: true };
  const set = { exercise, exerciseIndex: 0 };
  expect(targetDuration(exercise)).toBe(60);
  expect(defaultsForSet({ logs: [] }, set).duration).toBe(60);
  expect(defaultsForSet({ logs: [{ slot: '0:1', duration: 56 }] }, set).duration).toBe(56);
  expect(targetDuration({ duration: 30 })).toBe(30);
});
