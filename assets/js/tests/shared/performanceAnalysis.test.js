import { withProfileWeight, fitnessEvidence, goalAnalysis, guideSafety, referenceRequirements, referenceValue, rangeStatus, sameReference } from '../../shared/performanceAnalysis';

const date = Date.UTC(2026, 8, 1);
const week = 7 * 86400000;
const record = (load, index, options = {}) => ({
  id: 'test-' + index, date: date + index * week, values: { load }, variant: '', conditions: '',
  details: { standard: 'Strikte Ausführung', motion: 'Voller Zugweg', device: 'Gerät A' },
  extras: { reps: 8, reserve: 1 }, ...options
});

it('calculates outcomes using discipline-specific inputs and rejects unusable attempts', () => {
  expect(referenceValue('speed', { distance: 5000, seconds: 1500 })).toBe(12);
  expect(referenceValue('relativePower', { power: 280, bodyWeight: 70, seconds: 1200 })).toBe(4);
  expect(referenceValue('success', { valid: 4, attempts: 5 })).toBe(80);
  expect(referenceValue('success', { valid: 4, attempts: 3 })).toBeNull();
  expect(referenceValue('estimatedMax', { load: 100, reps: 12, reserve: 1 })).toBeNull();
});

it('does not score a technique or setting change as a performance change', () => {
  const records = Array.from({ length: 10 }, (_, index) => record(60 + index, index));
  records.push(record(50, 10, { variant: 'Größerer Bewegungsumfang' }));
  expect(goalAnalysis({ metric: 'load', tolerance: 1, records })).toMatchObject({
    trend: 'waiting', count: 1, forecast: null
  });
});

it('shows a supported trend and a one-week forecast after retrospective checks', () => {
  const records = Array.from({ length: 10 }, (_, index) => record(60 + index, index));
  expect(goalAnalysis({ metric: 'load', tolerance: 1, records }, { now: date + 9 * week })).toMatchObject({
    trend: 'improving', forecast: { value: 70, low: 69, high: 71, checks: 5 }
  });
});

it('reports observed effort separately from stable performance', () => {
  const records = Array.from({ length: 6 }, (_, index) => record(60, index, { effort: index < 3 ? 5 : 8 }));
  expect(goalAnalysis({ metric: 'load', tolerance: 1, records })).toMatchObject({
    trend: 'stable', effort: { first: 5, last: 8 }, effortIncrease: true, forecast: null
  });
});

it('uses the configured cutoffs for each of the four target bands', () => {
  const range = { minimum: 6.5, idealLow: 7, idealHigh: 8, maximum: 9 };
  expect(rangeStatus(range, 6)).toMatch(/^Zu wenig/);
  expect(rangeStatus(range, 6.5)).toMatch(/^Genug/);
  expect(rangeStatus(range, 8)).toMatch(/^Optimal/);
  expect(rangeStatus(range, 9.1)).toMatch(/^Zu viel/);
});

it('flags repeated paired observations without comparing unrelated variants', () => {
  const records = Array.from({ length: 3 }, (_, index) => [
    record(60, index, { id: 'left-' + index, side: 'left' }),
    record(54, index, { id: 'right-' + index, side: 'right' })
  ]).flat();
  expect(goalAnalysis({ metric: 'load', tolerance: 2, records })).toMatchObject({
    side: { count: 3, consistent: true, gap: 6 }
  });
});

it('requires the same duration before comparing ergometer tests', () => {
  const values = { power: 280, bodyWeight: 70, seconds: 1200 };
  const records = Array.from({ length: 10 }, (_, index) => record(60, index, { values }));
  records.push(record(60, 10, { values: { ...values, seconds: 600, power: 320 } }));
  expect(goalAnalysis({ metric: 'relativePower', tolerance: 0.1, records }).count).toBe(1);
});

it('uses a custom measurement with its chosen direction for the trend', () => {
  const records = Array.from({ length: 6 }, (_, index) =>
    record(0, index, { values: { customValue: 3 - index } }));
  expect(goalAnalysis({ metric: 'custom', customDirection: -1, tolerance: 0.1, records }))
    .toMatchObject({ trend: 'improving', delta: -3 });
});

it('uses the goal direction for weight change and preserves neutral tracking', () => {
  const records = Array.from({ length: 6 }, (_, index) =>
    record(0, index, { values: { bodyWeight: 80 - index }, conditions: 'Gleiche Waage' }));
  const goal = { discipline: 'wellbeing', metric: 'bodyWeight', tolerance: 0.1, records };
  expect(goalAnalysis({ ...goal, weightDirection: -1 }).trend).toBe('improving');
  expect(goalAnalysis({ ...goal, weightDirection: 1 }).trend).toBe('declining');
  expect(goalAnalysis(goal).trend).toBe('context');
});

it('does not compare different repetition standards at the same device', () => {
  const records = Array.from({ length: 6 }, (_, index) => record(index < 3 ? 20 : 25, index,
    { extras: { reps: index < 3 ? 8 : 1, reserve: 1 } }));
  const goal = { metric: 'load', tolerance: 1, records };
  expect(sameReference(goal, records[0], records[3])).toBe(false);
  expect(goalAnalysis(goal)).toMatchObject({ trend: 'waiting', count: 3, points: expect.arrayContaining([expect.objectContaining({ value: 25 })]) });
});

it('retains the raw value but omits the trend when structured standards are missing', () => {
  const records = Array.from({ length: 6 }, (_, index) => record(60, index, { extras: {} }));
  const goal = { metric: 'load', tolerance: 1, records };
  const result = goalAnalysis(goal);
  expect(result).toMatchObject({ trend: 'waiting', count: 0, forecast: null });
  expect(result.points).toHaveLength(6);
  expect(referenceRequirements(goal, records[0])).toEqual(['Gültige Wiederholungen', 'Wiederholungen in Reserve']);
});

it('splits holds by numeric assistance, including explicit zero assistance', () => {
  const records = Array.from({ length: 6 }, (_, index) => {
    const point = record(0, index, { values: { seconds: index < 3 ? 10 : 15 }, extras: { assistance: index < 3 ? 0 : 25 } });
    return { ...point, details: { ...point.details, lever: 'Front Lever' } };
  });
  const result = goalAnalysis({ discipline: 'skill', metric: 'hold', tolerance: 1, records });
  expect(result).toMatchObject({ trend: 'waiting', count: 3, comparisonMissing: [] });
});

it('splits readings if the device, movement or protocol version changed', () => {
  const first = record(60, 0);
  const goal = { metric: 'load' };
  expect(sameReference(goal, first, record(60, 1))).toBe(true);
  expect(sameReference(goal, first, { ...first, details: { ...first.details, device: 'Gerät B' } })).toBe(false);
  expect(sameReference(goal, first, { ...first, details: { ...first.details, motion: 'Halber Zugweg' } })).toBe(false);
  expect(sameReference(goal, first, { ...first, protocolVersion: 2 })).toBe(false);
});

it('suppresses and marks a forecast whose prediction day has passed', () => {
  const records = Array.from({ length: 10 }, (_, index) => record(60 + index, index));
  expect(goalAnalysis({ metric: 'load', tolerance: 1, records }, { now: date + 11 * week }))
    .toMatchObject({ forecastStale: true, forecast: null, trend: 'improving' });
});

it('aligns performance, recovery and exercise-specific load and reports the coverage', () => {
  const records = Array.from({ length: 6 }, (_, index) =>
    record(60, index, { sleep: index === 4 ? null : 8, effort: 5, recovery: index === 3 ? null : 4 }));
  const history = [{
    finishedAt: date + 4 * week, items: [{ id: 'target' }, { id: 'unrelated' }],
    logs: [{ slot: '0:1', duration: 30, effort: 5 }, { slot: '1:1', duration: 60, effort: 10 }]
  }];
  expect(goalAnalysis({ metric: 'load', tolerance: 1, records, exerciseIds: ['target'] }, { history }).alignedPeriods)
    .toMatchObject({ scope: 'goal', first: { measurements: 3, training: { sessions: 0 } },
      last: { measurements: 3, performance: { median: 60, count: 3 }, sleep: { median: 8, count: 2 },
        recovery: { median: 4, count: 2 }, training: { sessions: 1, sets: 1, seconds: 30, timed: 1, effort: { median: 5, count: 1 } } } });
});

it('steers away from repeat tests without a current check-in or while complaints are flagged', () => {
  const now = date + 12 * 3600000;
  expect(guideSafety({}, now)).toMatchObject({ status: 'unknown', repeatAllowed: false });
  for (const status of ['symptoms', 'illness', 'stopped', 'warning', 'cleared']) {
    expect(guideSafety({ checkIn: { date: now, status } }, now)).toMatchObject({ status, repeatAllowed: false });
  }
  expect(guideSafety({ checkIn: { date: now, status: 'clear' } }, now)).toMatchObject({ status: 'clear', repeatAllowed: true });
});

it('retains unresolved warning signs across later check-ins', () => {
  const now = date + 12 * 3600000;
  const checkIns = [{ date: now - week, status: 'warning' }, { date: now - 1, status: 'clear' }];
  expect(guideSafety({ checkIns }, now)).toMatchObject({ status: 'warning', repeatAllowed: false });
  expect(guideSafety({ checkIns, checkIn: { date: now, status: 'cleared' } }, now))
    .toMatchObject({ status: 'cleared', repeatAllowed: false });
});

it('shows measured change without assigning a trend or forecast before a personal threshold is set', () => {
  const records = Array.from({ length: 10 }, (_, index) => record(60 + index, index));
  expect(goalAnalysis({ metric: 'load', tolerance: null, records })).toMatchObject({
    trend: 'context', delta: 7, forecast: null
  });
});

it('uses only the linked plan for training context, including a replacement outside the test exercises', () => {
  const records = Array.from({ length: 6 }, (_, index) => record(60, index));
  const finishedAt = records.at(-1).date + 1000;
  const entry = (programId, id) => ({
    programId, finishedAt, items: [{ id }], logs: [{ slot: '0:1', reps: 6 }]
  });
  const result = goalAnalysis({
    metric: 'load', tolerance: 1, records, programId: 'plan-a', exerciseIds: ['test-exercise']
  }, { history: [entry('plan-a', 'replacement'), entry('plan-b', 'test-exercise'), entry(null, 'test-exercise')] });
  expect(result.alignedPeriods.last.training).toMatchObject({ sessions: 1, sets: 1 });
});

it('keeps test results visible but starts a fresh comparison when interval recovery changes', () => {
  const effort = { kind: 'work', seconds: 30, targetSeconds: 30 };
  const records = Array.from({ length: 6 }, (_, index) => record(0, index, {
    values: { seconds: index < 3 ? 120 : 105, distance: 400 },
    sections: [effort, { kind: 'recovery', seconds: index < 3 ? 30 : 60 }, effort]
  }));
  const goal = { metric: 'time', tolerance: 1, records };
  expect(sameReference(goal, records[0], records[3])).toBe(false);
  expect(goalAnalysis(goal)).toMatchObject({ trend: 'waiting', count: 3, forecast: null });
  expect(goalAnalysis(goal).points).toHaveLength(6);
});

it('checks the latest performance against the explicit task target and expires it on the chosen day', () => {
  const goal = { metric: 'load', discipline: 'strength', target: 20, validForDays: 7, records: [record(22, 0)] };
  const points = goalAnalysis(goal).points;
  expect(fitnessEvidence(goal, points, date)).toMatchObject({ status: 'documented', targetReached: true, ageDays: 0 });
  expect(fitnessEvidence(goal, points, date + week)).toMatchObject({ status: 'expired', ageDays: 7 });
  const changed = { ...goal, protocolVersions: [{ version: 1 }, { version: 2 }] };
  expect(fitnessEvidence(changed, points, date).status).toBe('unmeasured');
  const stopped = { ...goal, records: [...goal.records, record(0, 1, { values: {}, healthStatus: 'stopped' })] };
  expect(fitnessEvidence(stopped, points, date + week)).toMatchObject({ status: 'interrupted', point: null });
});


test('linked weight goals use dated profile values and reflect corrections and deletion without duplicating tests', () => {
  const goal = { metric: 'bodyWeight', measurementSource: 'profile', records: [{ values: { bodyWeight: 99 } }] };
  const first = { date: '2026-01-03', values: { weight: 79 } };
  const second = { date: '2026-01-06', values: { weight: 78 } };
  expect(withProfileWeight(goal, [first, second]).records.map(record => record.values.bodyWeight)).toEqual([79, 78]);
  expect(withProfileWeight(goal, [{ ...second, values: { weight: 77.5 } }]).records.map(record => record.values.bodyWeight)).toEqual([77.5]);
  expect(goal.records).toEqual([{ values: { bodyWeight: 99 } }]);
});
