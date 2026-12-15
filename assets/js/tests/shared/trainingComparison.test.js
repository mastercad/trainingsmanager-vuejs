import { comparisonGroup, comparisonWeeks } from '../../shared/trainingComparison';

const monday = new Date(2026, 11, 14, 12).getTime();
const previousMonday = new Date(2026, 11, 7, 12).getTime();
const row = { id: 'rowing', name: 'Rudern', reps: 6, weight: 20, sets: 2 };
const pull = { id: 'pull', name: 'Zug am Band', reps: 12, weight: 0, sets: 1 };
const push = { id: 'push', name: 'Liegestütz', reps: 8, weight: 0, sets: 1 };
const cycling = { id: 'cycling', name: 'Radfahren', duration: 300, sets: 1 };
const catalog = [
  { id: 'rowing', movement: 'horizontal-pull' },
  { id: 'pull', movement: 'horizontal-pull' },
  { id: 'push', movement: 'horizontal-push' },
  { id: 'cycling', measurement: 'cardio' }
];

it('compares edited and substituted exercises by movement and their respective prescription', () => {
  const report = comparisonWeeks([
    { finishedAt: previousMonday, items: [row], logs: [{ slot: '0:1', reps: 6, weight: 20 }] },
    { finishedAt: monday, items: [pull, push, cycling], logs: [
      { slot: '0:1', reps: 11, weight: 0 },
      { slot: '1:1', reps: 8, weight: 0 },
      { slot: '2:1', duration: 330 }
    ] }
  ], catalog, monday);

  const [before, after] = report.weeks;
  expect(before.groups.get('horizontal-pull')).toMatchObject({ planned: 2, performed: 1, targetMet: 1 });
  expect(after.groups.get('horizontal-pull')).toMatchObject({ planned: 1, performed: 1, targetMet: 0 });
  expect(after.groups.get('horizontal-push')).toMatchObject({ performed: 1, targetMet: 1 });
  expect(after.groups.get('cardio')).toMatchObject({ performed: 1, seconds: 330, targetMet: 1 });
});

it('keeps logged classifications and distinguishes unknown context from inactivity', () => {
  const report = comparisonWeeks([
    { finishedAt: previousMonday, items: [row], logs: [{ slot: '0:1', analysis: { group: 'horizontal-pull' } }] },
    { finishedAt: monday, items: [], logs: [{ name: 'Unbekannt' }] }
  ], [], monday);

  expect(report.weeks[0].groups.get('horizontal-pull').performed).toBe(1);
  expect(report.weeks[1]).toMatchObject({ observed: true, unclassified: 1 });
  expect(comparisonGroup({ style: 'Isometrie', movement: 'horizontal-push' }, { duration: 20 })).toBe('horizontal-push');
});

it('includes unlogged appointments, preserves saved prescriptions and distinguishes a documented replacement', () => {
  const block = {
    id: 'block', block: {
      start: '2026-12-07',
      weeks: [{ units: [{ id: 'unit', name: 'Einheit', days: [1, 2, 3, 5], items: [row] }] }]
    }
  };
  const entry = {
    finishedAt: new Date(2026, 11, 8, 12).getTime(), programId: 'block', blockStart: '2026-12-07', unitId: 'unit',
    scheduledFor: '2026-12-08', plannedItems: [{ ...row, sets: 1 }], items: [pull],
    logs: [{ slot: '0:1', reps: 12, weight: 0 }]
  };
  const today = new Date(2026, 11, 9, 12).getTime();
  const report = comparisonWeeks([entry], catalog, today, block);
  expect(report.weeks.at(-1).occurrences.map(occurrence => occurrence.status))
    .toEqual(['missed', 'replaced', 'open', 'open']);
  expect(report.weeks.at(-1).scheduled.get('horizontal-pull')).toBe(7);
  expect(report.coverage).toEqual({ recorded: 1, movement: 1, muscles: 0, strength: 1 });
});

it('does not project an unversioned recurring calendar onto past days without entries', () => {
  const recurring = { id: 'recurring', units: [{ id: 'unit', name: 'Einheit', days: [1, 3], items: [row] }] };
  const today = new Date(2026, 11, 9, 12).getTime();
  const report = comparisonWeeks([], catalog, today, recurring);
  expect(report.weeks.at(-1).occurrences.map(occurrence => occurrence.date)).toEqual(['2026-12-09']);
});

it('includes missed dates in a historical recurring schedule across schedule edits', () => {
  const mondayUnit = { id: 'one', name: 'Einheit', days: [1], items: [row] };
  const fridayUnit = { ...mondayUnit, days: [5] };
  const program = { id: 'ongoing', units: [fridayUnit] };
  const versions = [
    { from: '2026-12-07', programId: 'ongoing', programName: 'Plan', units: [mondayUnit] },
    { from: '2026-12-10', programId: 'ongoing', programName: 'Plan', units: [fridayUnit] },
    { from: '2026-12-16', programId: null, units: [] }
  ];
  const report = comparisonWeeks([], catalog, new Date(2026, 11, 16, 12).getTime(), program, versions);
  expect(report.weeks.flatMap(week => week.occurrences.map(entry => [entry.date, entry.status])))
    .toEqual([['2026-12-07', 'missed'], ['2026-12-11', 'missed']]);
});

it('uses catalogue movement for old generic logs and offers unrelated catalogue movements without counting them', () => {
  const now = new Date(2026, 11, 15, 12).getTime();
  const catalog = [{ id: 'plank', movement: 'trunk-anti-extension' }, { id: 'curl', movement: 'knee-flex', movementLabel: 'Knie beugen' }];
  const history = [{
    finishedAt: now,
    items: [{ id: 'plank', name: 'Unterarmstütz', sets: 1, duration: 30 }],
    logs: [{ slot: '0:1', duration: 30, analysis: { group: 'hold' } }]
  }];
  const report = comparisonWeeks(history, catalog, now);
  expect(report.weeks.at(-1).groups.get('trunk-anti-extension').performed).toBe(1);
  expect(report.otherGroups).toEqual([{ key: 'knee-flex', label: 'Knie beugen' }]);
  expect(report.weeks.at(-1).groups.has('knee-flex')).toBe(false);
});

it('combines different catalogue exercises under a newly defined movement label', () => {
  const now = new Date(2026, 11, 15, 12).getTime();
  const movement = 'custom-547fc42d1df9498ab71ae109';
  const catalog = [
    { id: 'a', movement, movementLabel: 'Seitlicher Ausfallschritt mit Rotation' },
    { id: 'b', movement, movementLabel: 'Seitlicher Ausfallschritt mit Rotation' }
  ];
  const history = [{
    finishedAt: now,
    items: [{ id: 'a', sets: 1, reps: 6 }, { id: 'b', sets: 1, reps: 6 }],
    logs: [{ slot: '0:1', reps: 6 }, { slot: '1:1', reps: 6, analysis: { group: movement } }]
  }];
  const report = comparisonWeeks(history, catalog, now);
  expect(report.groups).toEqual([{ key: movement, label: catalog[0].movementLabel }]);
  expect(report.weeks.at(-1).groups.get(movement).performed).toBe(2);
});
