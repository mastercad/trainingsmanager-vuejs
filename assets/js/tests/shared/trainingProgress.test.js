import { exerciseProgress, filterTrainingHistory, trainingWeeks } from '../../shared/trainingProgress';

const cardio = {
  startedAt: new Date(2026, 11, 12, 8).getTime(),
  finishedAt: new Date(2026, 11, 12, 9).getTime(),
  name: 'Kondition', incomplete: false,
  logs: [{ name: 'Air Bike', reps: null, weight: 0, duration: 35, distance: 125 }]
};
const old = {
  startedAt: new Date(2026, 9, 20, 8).getTime(),
  finishedAt: new Date(2026, 9, 20, 9).getTime(),
  name: 'Training am Kabelzug', incomplete: true,
  logs: [{ name: 'Rudern', reps: 6, weight: 12 }]
};

test('provides timed progress with real durations and distances, never zero repetitions for a timed exercise', () => {
  expect(exerciseProgress([cardio], 'Air Bike', 'duration')[0].value).toBe(35);
  expect(exerciseProgress([cardio], 'Air Bike', 'distance')[0].value).toBe(125);
  expect(exerciseProgress([cardio], 'Air Bike', 'reps')).toEqual([]);
  expect(exerciseProgress([cardio], 'Air Bike', 'weight')).toEqual([]);
});

test('filters recorded workouts by period, title and exercise', () => {
  const now = new Date(2026, 11, 14, 12).getTime();
  expect(filterTrainingHistory([cardio, old], { query: 'Rudern', days: 0 }, now)).toEqual([old]);
  expect(filterTrainingHistory([cardio, old], { query: '', days: 28 }, now)).toEqual([cardio]);
  expect(filterTrainingHistory([cardio, old], { query: 'Kondition', days: 0 }, now)).toEqual([cardio]);
});

test('groups completed units by calendar week and leaves unfinished sessions out of the count', () => {
  const now = new Date(2026, 11, 14, 12).getTime();
  const values = trainingWeeks([cardio, { ...cardio, incomplete: true }], now);
  expect(values.map(week => week.count)).toEqual([0, 0, 1, 0]);
});
