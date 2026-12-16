import { blockReview, enduranceProfile, enduranceSections, intensityWeeks } from '../../shared/sportAnalysis';

const date = value => new Date(value + 'T12:00:00').getTime();
const item = { id: 'bike', name: 'Fahrrad' };
const workout = (day, power) => ({
  finishedAt: date(day), items: [item],
  logs: [{ slot: '0:1', duration: 600, effort: 5, analysis: { discipline: 'cycle', power } }]
});

it('counts recorded minutes in the athlete’s zones and keeps missing readings visible', () => {
  const history = [workout('2026-12-10', 160), workout('2026-12-10', undefined), workout('2026-12-11', 220)];
  const weeks = intensityWeeks(history, [], date('2026-12-12'), 'cycle', 'power', [120, 160, 200, 240]);
  expect(weeks.at(-1)).toMatchObject({ bins: [0, 0, 600, 600, 0], unknown: 600 });
  expect(intensityWeeks(history, [], date('2026-12-12'), 'run', 'heartRate', [120, 135, 150, 165]).at(-1).unknown).toBe(0);
});

it('keeps test duration and conditions visible and compares only equal-length sections', () => {
  expect(enduranceSections('cycle', [{ seconds: 60, power: 200 }, { seconds: 60, power: 180 }]).fade).toBeNull();
  const work = { kind: 'work', seconds: 60, power: 200, targetMin: 190, targetMax: 210, targetSeconds: 60 };
  const evaluated = enduranceSections('cycle', [{ kind: 'recovery', seconds: 60, power: 100 }, work,
    { ...work, power: 180 }, { kind: 'recovery', seconds: 60, power: 0 }]);
  expect(evaluated.fade).toBe(10);
  expect(evaluated.measured[1]).toMatchObject({ targetResult: 'met', timingDifference: 0 });
  expect(evaluated.measured[2]).toMatchObject({ targetResult: 'outside', timingDifference: 0 });
  expect(enduranceSections('cycle', [work, { ...work, seconds: 40 }]).fade).toBeNull();
  expect(enduranceSections('cycle', [work, { ...work, targetMin: 220, targetMax: 230 }]).fade).toBeNull();
  expect(enduranceSections('cycle', [{ seconds: 60, power: 200 }, { seconds: 30, power: 180 }]).fade).toBeNull();
  const records = [
    { date: date('2026-12-01'), values: { seconds: 600, power: 260 }, conditions: 'Ergometer A' },
    { date: date('2026-12-03'), values: { seconds: 1200, power: 240 }, conditions: 'Ergometer A' },
    { date: date('2026-12-04'), values: { seconds: 600, power: 250 }, conditions: 'Ergometer B' }
  ];
  expect(enduranceProfile([{ discipline: 'cycle', metric: 'power', tolerance: 1, records }], 'cycle'))
    .toMatchObject([{ seconds: 600, value: 260 }, { seconds: 1200, value: 240 }, { seconds: 600, value: 250 }]);
});

it('checks logged exposure against the block plan and compares a compatible endpoint only', () => {
  const goal = {
    metric: 'power', tolerance: 5,
    review: { from: '2026-12-01', to: '2026-12-08', baselineId: 'a', focus: 'cycle', target: 20 },
    records: [
      { id: 'a', date: date('2026-11-30'), values: { power: 200, seconds: 600 }, conditions: 'A' },
      { id: 'b', date: date('2026-12-08'), values: { power: 215, seconds: 600 }, conditions: 'A' },
      { id: 'c', date: date('2026-12-09'), values: { power: 260, seconds: 300 }, conditions: 'A' }
    ]
  };
  expect(blockReview(goal, [workout('2026-11-26', 170), workout('2026-12-03', 180), workout('2026-12-04', 190)], [], date('2026-12-10')))
    .toMatchObject({ before: { amount: 10 }, current: { amount: 20, sessions: 2 }, targetMet: true, result: 'improved', change: 15 });
  expect(blockReview({ ...goal, tolerance: null }, [], [], date('2026-12-10')))
    .toMatchObject({ change: 15, after: { id: 'b' }, result: null });
});

it('includes newly classified endurance exercises only in the selected activity', () => {
  const catalog = [{ id: 'ski', measurement: 'cardio', requiredEquipment: ['Ski-Ergometer'] }];
  const entry = {
    finishedAt: date('2026-12-10'), items: [{ id: 'ski' }],
    logs: [{ slot: '0:1', duration: 540, analysis: { power: 170 } }]
  };
  const lastWeek = (discipline, ids) => intensityWeeks([entry], catalog, date('2026-12-12'), discipline, 'power', [100, 140, 180, 220], ids).at(-1);
  expect(lastWeek('cycle').bins).toEqual([0, 0, 0, 0, 0]);
  expect(lastWeek('endurance', ['ski']).bins).toEqual([0, 0, 540, 0, 0]);
});
