import { workoutFitness } from '../../shared/workoutFitness';

const observation = (at, sets, exerciseCompleted = true) => ({
  at, exerciseCompleted, sets: sets.map(set => ({ context: 'Gleicher Aufbau', ...set }))
});

it('compares running distance, pace and pulse with matching ascent and rejects a different profile or incomplete set sequence', () => {
  const values = { kind: 'cardio', metres: 5000, seconds: 1500, heartRate: 150, ascent: 25 };
  const observations = [
    observation(4, [{ ...values, seconds: 1450, heartRate: 145 }]),
    observation(3, [{ ...values, ascent: 0 }]),
    observation(2, [values], false),
    observation(1, [values])
  ];
  const result = workoutFitness({ observations }, 4);
  expect(result.latest.metrics).toMatchObject({ metres: 5000, pulse: 145, ascent: 25 });
  expect(result.comparable).toHaveLength(1);
  expect(result.comparable[0]).toMatchObject({ at: 1, basis: 'paceAndPulse', change: 'lowerPulse' });
});

it('compares strength with equal repetitions and reserve and excludes a different repetition sequence', () => {
  const set = { repetitions: 8, weight: 20, reserve: 2 };
  const observations = [
    observation(3, [{ ...set, weight: 22 }, { ...set, weight: 22 }]),
    observation(2, [{ ...set, repetitions: 6 }, { ...set, repetitions: 10 }]),
    observation(1, [set, set])
  ];
  const result = workoutFitness({ observations }, 3);
  expect(result.comparable).toHaveLength(1);
  expect(result.comparable[0]).toMatchObject({ basis: 'loadAtReps', change: 'higherLoad' });
});

it('weights cycling power and pulse by duration and excludes changed work intervals', () => {
  const first = { seconds: 30, power: 200, heartRate: 130 };
  const second = { seconds: 60, power: 260, heartRate: 160 };
  const observations = [
    observation(3, [{ ...first, power: 210 }, { ...second, power: 270 }]),
    observation(2, [{ ...first, seconds: 40 }, { ...second, seconds: 50 }]),
    observation(1, [first, second])
  ];
  const result = workoutFitness({ observations }, 3);
  expect(result.latest.metrics).toMatchObject({ seconds: 90, pulse: 150, power: 250 });
  expect(result.comparable).toHaveLength(1);
  expect(result.comparable[0]).toMatchObject({ basis: 'powerAtDuration', change: 'higherPower' });
});

it('uses logged belt settings without inventing distance and keeps changed incline out of the comparison', () => {
  const phase = { at: 0, speed: 5, incline: 2 };
  const observations = [
    observation(3, [{ seconds: 180, heartRate: 130, treadmillPhases: [{ ...phase, speed: 6 }] }]),
    observation(2, [{ seconds: 180, treadmillPhases: [{ ...phase, incline: 3 }] }]),
    observation(1, [{ seconds: 180, treadmillPhases: [phase] }])
  ];
  const result = workoutFitness({ observations }, 3);
  expect(result.latest.metrics).toMatchObject({ metres: null, speed: null, beltSpeed: 6, pulse: 130 });
  expect(result.comparable).toHaveLength(1);
  expect(result.comparable[0]).toMatchObject({ at: 1, basis: 'beltSpeedAtDuration', change: 'higherBeltSpeed' });
});

it('includes every entry on the same day and exposes discordant measurements', () => {
  const day = 86400000;
  const now = new Date(2026, 11, 16, 18).getTime();
  const run = { kind: 'cardio', metres: 5000, seconds: 1500, heartRate: 150, ascent: 25 };
  const observations = [
    observation(now - day, [{ ...run, seconds: 1450, heartRate: 145 }]),
    observation(now - day - 5000, [{ ...run, seconds: 1550, heartRate: 155 }]),
    observation(now - 3 * day, [{ ...run, seconds: 1550, heartRate: 155 }]),
    observation(now - 8 * day, [run]),
    observation(now - 10 * day, [run])
  ];
  const result = workoutFitness({ observations }, now);
  expect(result.recurring).toMatchObject({ matchedRecent: 3, matchedPrior: 2, unmatchedRecent: 0 });
  expect(result.recurring.pairs).toHaveLength(6);
  expect(result.recurring.pairs).toEqual(expect.arrayContaining([
    expect.objectContaining({ from: now - 8 * day, to: now - day, change: 'lowerPulse' }),
    expect.objectContaining({ from: now - 10 * day, to: now - day - 5000, change: 'higherPulse' }),
    expect.objectContaining({ from: now - 10 * day, to: now - 3 * day, change: 'higherPulse' })
  ]));
  expect(result.recent).toMatchObject({ sessions: 3, sets: 3, metres: 15000 });
});

describe('comparability across plan layouts and training histories', () => {
  const day = 86400000;
  const now = new Date(2026, 11, 16, 18).getTime();
  const dose = { kind: 'strength', repetitions: 8, weight: 20, reserve: 2 };
  const strength = (days, name, extra = {}) => ({
    ...observation(now - days * day, [dose, dose]), planName: name, plannedRestSeconds: 90, ...extra
  });

  it.each([
    ['Ganzkörperplan', 'Split · Tag zwei'],
    ['Block Woche eins', 'Block Woche vier'],
    [null, 'Kalenderplan'],
    ['Archivierter Plan', null]
  ])('keeps the same documented task comparable across %s and %s', (earlier, latest) => {
    const report = workoutFitness({ observations: [strength(8, earlier), strength(1, latest)] }, now);
    expect(report.latest.observation.planName).toBe(latest);
    expect(report.comparable.map(sample => sample.observation.planName)).toEqual([earlier]);
  });

  it.each([
    ['geänderte Sollpause', { plannedRestSeconds: 30 }],
    ['abweichender Aufbau', { sets: [dose, dose].map(set => ({ ...set, context: 'Anderes Gerät' })) }],
    ['ungeplante Unterbrechung', { exerciseCompleted: false }],
    ['fehlende Angaben zum Aufbau', { sets: [dose, dose] }],
    ['weniger Durchgänge', { sets: [{ ...dose, context: 'Gleicher Aufbau' }] }]
  ])('shows the earlier raw record but excludes %s from the comparison', (reason, extra) => {
    const report = workoutFitness({ observations: [strength(1, 'Plan A'), strength(8, 'Plan A', extra)] }, now);
    expect(report.sessions).toHaveLength(2);
    expect(report.comparable).toEqual([]);
  });

  it('uses the latest measured workout across unsorted, legacy, future and feedback-only records', () => {
    const report = workoutFitness({ observations: [
      strength(20, 'Alt'),
      strength(-3, 'Zukunft'),
      strength(1, 'Nur Rückmeldung', { sets: [], practiceNote: 'unsure' }),
      strength(4, 'Jüngste Messung'),
      strength(8, null)
    ] }, now);
    expect(report.latest.observation.planName).toBe('Jüngste Messung');
    expect(report.sessions.map(entry => entry.observation.planName)).toEqual(['Jüngste Messung', null, 'Alt']);
    expect(report.recent).toMatchObject({ sessions: 1, sets: 2 });
    expect(report.preceding).toMatchObject({ sessions: 1, sets: 2 });
    expect(report.recurring.pairs).toHaveLength(1);
  });

  it('keeps pace usable when one of the matched runs has no pulse measurement', () => {
    const run = { kind: 'cardio', metres: 3000, seconds: 900, ascent: 0 };
    const report = workoutFitness({ observations: [
      observation(now - day, [{ ...run, seconds: 850, heartRate: 145 }]),
      observation(now - 8 * day, [run])
    ] }, now);
    expect(report.comparable[0]).toMatchObject({ basis: 'paceAtDistance', change: 'faster' });
    expect(report.comparable[0].metrics.pulse).toBeNull();
  });
});

it('counts distinct sessions with identical timestamps and keeps partial work in the weekly totals', () => {
  const now = new Date(2026, 11, 16, 18).getTime();
  const at = now - 1000;
  const cardio = { seconds: 900, metres: 2500, heartRate: 144 };
  const observations = [
    { ...observation(at, [cardio]), sessionIndex: 1 },
    { ...observation(at, [cardio]), sessionIndex: 2 },
    { ...observation(at, [{ seconds: 180, metres: 200 }, { metres: 100 }], false), sessionIndex: 3 }
  ];
  const result = workoutFitness({ observations }, now);
  expect(result.recent).toEqual({ sessions: 3, sets: 4, metres: 5300, seconds: 1980 });
  expect(result.comparable).toHaveLength(1);
});

it('reports weekly work even when none of the entries is complete enough for a performance finding', () => {
  const now = new Date(2026, 11, 16, 18).getTime();
  const observations = [observation(now, [{ metres: 500 }], false)];
  const result = workoutFitness({ observations }, now);
  expect(result.latest).toBeUndefined();
  expect(result.recent).toEqual({ sessions: 1, sets: 1, metres: 500, seconds: null });
});

describe('observed recovery and repeated workload', () => {
  const day = 86400000;
  const now = new Date(2026, 11, 16, 18).getTime();
  const interval = (power, restBefore) => ({ kind: 'cardio', seconds: 60, power, heartRate: 150, restBefore });

  it('uses the actual pauses and does not infer a pause from the plan', () => {
    const row = (days, restBefore) => ({
      ...observation(now - days * day, [interval(200, null), interval(210, restBefore)]),
      plannedRestSeconds: 60
    });
    const report = workoutFitness({ observations: [row(1, 60), row(2, 20), row(3, null), row(4, 60)] }, now);
    expect(report.comparable.map(item => item.at)).toEqual([now - 4 * day]);
    expect(report.latest.sequence).toMatchObject({ pauses: [60], missingPauses: 0 });
  });

  it('uses distinct training units as evidence and reports overlap between the observed ranges', () => {
    const row = (days, metres, seconds) => observation(now - days * day, [{ kind: 'cardio', metres, seconds }]);
    const report = workoutFitness({ observations: [
      row(1, 5000, 1490), row(2, 5000, 1520), row(8, 5000, 1500), row(9, 5000, 1510)
    ] }, now);
    expect(report.recurring.pairs).toHaveLength(4);
    expect(report.recurring.evidence[0]).toMatchObject({
      basis: 'paceAtDistance', recentUnits: 2, priorUnits: 2,
      readings: [{ key: 'speed', direction: 'overlap' }]
    });
  });

  it('compares the final intervals with the earlier ones only when dose and pauses are known', () => {
    const row = observation(now, [
      interval(200, null), interval(210, 60), interval(220, 65), interval(195, 70), interval(200, 60), interval(205, 60)
    ]);
    const result = workoutFitness({ observations: [row] }, now);
    expect(result.latest.sequence).toMatchObject({
      pauses: [60, 65, 70, 60, 60], missingPauses: 0,
      finish: { key: 'power', earlier: { min: 195, max: 220 }, last: { min: 200, max: 205 }, direction: 'overlap' }
    });
    row.sets[3].restBefore = null;
    expect(workoutFitness({ observations: [row] }, now).latest.sequence.finish).toBeNull();
  });
});

it('separates a repeatable work dose from a recurring late drop in that dose', () => {
  const day = 86400000;
  const now = new Date(2026, 11, 16, 18).getTime();
  const ride = (days, last) => observation(now - days * day, [230, 240, 235, 230, ...last].map((power, index) => ({
    kind: 'cardio', seconds: 60, power, restBefore: index === 0 ? null : 60
  })));
  const previous = ride(8, [230, 235]);
  const stable = workoutFitness({ observations: [ride(1, [230, 235]), ride(3, [235, 240]), previous] }, now);
  expect(stable.recurring.evidence[0].capacity).toMatchObject({
    status: 'sustained', sets: 6, seconds: { min: 360, max: 360 }, key: 'power',
    last: { min: 230, max: 240 }, pauses: { min: 60, max: 60 }
  });
  const drops = workoutFitness({ observations: [ride(1, [195, 205]), ride(3, [200, 220]), previous] }, now);
  expect(drops.recurring.evidence[0].capacity).toMatchObject({
    status: 'lateDrop', sets: 6, last: { min: 195, max: 220 }
  });
  const mixed = workoutFitness({ observations: [ride(1, [230, 235]), ride(3, [200, 220]), previous] }, now);
  expect(mixed.recurring.evidence[0].capacity.status).toBe('varied');
});

it('retains the difference in strength load when reserve was not entered and identifies its weaker comparison basis', () => {
  const values = { repetitions: 8, weight: 20 };
  const observations = [observation(2, [{ ...values, weight: 22 }]), observation(1, [values])];
  expect(workoutFitness({ observations }, 2).comparable[0]).toMatchObject({
    basis: 'loadAtRecordedReps', change: 'higherLoad'
  });
});

it('compares matching equipment readings and keeps changed or missing readings outside that comparison', () => {
  const values = { repetitions: 8, weight: 20, reserve: 2 };
  const observations = [
    observation(4, [{ ...values, weight: 22, deviceMeasurements: { '18:22': 2, '18:41': 'neutral' } }]),
    observation(3, [{ ...values, deviceMeasurements: { '18:22': 3, '18:41': 'neutral' } }]),
    observation(2, [values]),
    observation(1, [{ ...values, deviceMeasurements: { '18:41': 'neutral', '18:22': 2 } }]),
  ];
  const result = workoutFitness({ observations }, 4);
  expect(result.comparable.map(item => item.at)).toEqual([1]);
});


it('compares changed load at matching device settings and excludes changed device assistance', () => {
  const set = (weight, assistance) => ({
    repetitions: 8, weight, reserve: 2,
    deviceConditions: { '1:2': assistance }, deviceMeasurements: { '1:1': weight, '1:2': assistance }
  });
  const observations = [observation(3, [set(22, 10)]), observation(2, [set(20, 15)]), observation(1, [set(20, 10)])];
  const result = workoutFitness({ observations }, 3);
  expect(result.comparable).toHaveLength(1);
  expect(result.comparable[0]).toMatchObject({ at: 1, basis: 'loadAtReps', change: 'higherLoad' });
});


it('uses the recorded per-device load and does not compare it with a different measurement source', () => {
  const set = (value, id = '1:8') => ({
    repetitions: 8, weight: 20, reserve: 2,
    deviceConditions: {}, deviceLoad: { id, label: 'Gewicht pro Hantel', value }
  });
  const result = workoutFitness({ observations: [observation(3, [set(22)]),
    observation(2, [set(20, '1:10')]), observation(1, [set(20)])] }, 3);
  expect(result.latest.metrics).toMatchObject({ loads: [22], loadLabels: ['Gewicht pro Hantel'] });
  expect(result.comparable).toHaveLength(1);
  expect(result.comparable[0]).toMatchObject({ at: 1, change: 'higherLoad' });
});


it('compares measured cycling speed by duration and separates readings with another setup or source', () => {
  const set = (speed, id = '1:8', resistance = 5) => ({
    kind: 'cardio', discipline: 'cycle', seconds: 600, heartRate: 145,
    deviceConditions: { '1:2': resistance }, devicePace: { id, value: speed }
  });
  const observations = [observation(4, [set(24)]), observation(3, [set(22, '1:9')]),
    observation(2, [set(20, '1:8', 3)]), observation(1, [set(22)])];
  const result = workoutFitness({ observations }, 4);
  expect(result.latest.metrics).toMatchObject({ deviceSpeed: 24, pulse: 145 });
  expect(result.comparable).toHaveLength(1);
  expect(result.comparable[0]).toMatchObject({ at: 1, basis: 'deviceSpeedAtDuration', change: 'higherDeviceSpeed' });
  expect(result.capacity.intensity).toContainEqual({ key: 'deviceSpeed', values: { min: 22, max: 24 } });
});
