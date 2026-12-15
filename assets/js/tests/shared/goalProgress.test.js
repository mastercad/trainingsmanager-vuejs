import { goalProgress } from '../../shared/trainingProgress';

const workout = (duration, phases = [], feedback = 'good') => ({
  guided: true, guidanceGoal: 'endurance', feedback, logs: [{ name: 'Gehen am Laufband', duration, treadmillPhases: phases }]
});
test('reports comparable duration and distinguishes an intentional reduction', () => {
  expect(goalProgress([workout(120), workout(90)], { goal: 'endurance' })).toMatchObject({ kind: 'change', difference: 30, metric: 'duration' });
  expect(goalProgress([workout(60), workout(90, [], 'hard')], { goal: 'endurance' })).toMatchObject({ kind: 'adjusted' });
});
test('requires comparable treadmill settings and excludes incomplete workouts', () => {
  expect(goalProgress([workout(120, [{ at: 0, speed: 4 }]), workout(90, [{ at: 0, speed: 3 }])], { goal: 'endurance' })).toMatchObject({ kind: 'different' });
  expect(goalProgress([{ ...workout(120), incomplete: true }, workout(90)], { goal: 'endurance' })).toMatchObject({ kind: 'waiting' });
});
