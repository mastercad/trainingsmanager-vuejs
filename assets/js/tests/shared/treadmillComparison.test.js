import { treadmillComparison } from '../../shared/trainingProgress';

const name = 'Gehen am Laufband';
const session = (finishedAt, duration, treadmillPhases, incomplete = false) => ({
  startedAt: finishedAt - 100,
  finishedAt,
  incomplete,
  logs: [{ name, duration, treadmillPhases }, { name: 'Andere Übung', duration: 300 }]
});

it('matches only the chosen exercise and keeps unknown phases unknown', () => {
  const withSettings = session(250, 45, [{ at: 0, speed: 3.5, incline: 0 }]);
  const unknown = session(500, 60);
  expect(treadmillComparison([withSettings, unknown], name, false).map(entry => entry.rounds)).toEqual([
    [{ name, duration: 60, treadmillPhases: undefined }],
    [{ name, duration: 45, treadmillPhases: [{ at: 0, speed: 3.5, incline: 0 }] }]
  ]);
  expect(treadmillComparison([withSettings, unknown], 'Andere Übung', false)).toEqual([]);
});

it('only includes a partial attempt when requested and compares the two most recent entries', () => {
  const phases = [{ at: 0, speed: 3.5, incline: 0 }];
  const history = [session(200, 30, phases), session(400, 40, phases, true), session(300, 35, phases)];
  expect(treadmillComparison(history, name, false).map(entry => entry.finishedAt)).toEqual([300, 200]);
  expect(treadmillComparison(history, name, true).map(entry => entry.finishedAt)).toEqual([400, 300]);
});
