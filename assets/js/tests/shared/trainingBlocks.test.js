import { blockReport, blockWeekDate, copiedBlockWeek, formerBlockOccurrences, localTrainingDate, recordRecurringCalendar, scheduledUnits, validBlockStart } from '../../shared/trainingBlocks';
import { compareWorkspace, mergeWorkspace } from '../../shared/workspaceMerge';

const item = { id: 'bank', name: 'Bankdrücken', sets: 2, reps: 5, weight: 80, rest: 120 };
const unit = { id: 'kraft', name: 'Krafteinheit', days: [0], items: [item] };
const program = {
  id: 'block', units: [unit], block: { start: '2026-03-29', weeks: [
    copiedBlockWeek([unit]), copiedBlockWeek([{ ...unit, days: [] }])
  ] }
};

test('block dates follow the local calendar across daylight saving and stop after the block', () => {
  expect(localTrainingDate(new Date(2026, 2, 29, 0, 10))).toBe('2026-03-29');
  expect(blockWeekDate(program.block.start, 1)).toBe('2026-04-05');
  expect(scheduledUnits(program, new Date(2026, 2, 22, 12))).toEqual([]);
  expect(scheduledUnits(program, new Date(2026, 2, 29, 12))).toEqual([unit]);
  expect(scheduledUnits(program, new Date(2026, 3, 5, 12))).toEqual([]);
  expect(scheduledUnits(program, new Date(2026, 3, 12, 12))).toEqual([]);
  expect(validBlockStart('2026-02-29')).toBe(false);
  expect(validBlockStart('2028-02-29')).toBe(true);
});

test('each scheduled date counts once and later partial attempts do not replace a completed result', () => {
  const occurrence = { programId: 'block', unitId: 'kraft', blockStart: '2026-03-29', scheduledFor: '2026-03-29' };
  const entry = { ...occurrence, finishedAt: 100, logs: [{ reps: 6, weight: 85 }] };
  const partial = { ...occurrence, finishedAt: 200, incomplete: true, logs: [{ reps: 3, weight: 85 }] };
  const [results, rest] = blockReport(program, [partial, entry, { ...entry, finishedAt: 300, blockStart: '2026-03-01' }]);
  expect(results.completed).toBe(1);
  expect(results.sessions[0].attempts).toBe(2);
  expect(results.scheduled).toMatchObject({ sets: 2, reps: 10, load: 800 });
  expect(results.performed).toMatchObject({ sets: 1, reps: 6, load: 510 });
  expect(rest.sessions).toEqual([]);
  expect(blockReport(program, [partial])[0]).toMatchObject({ completed: 0, recorded: 1 });
});

test('block-only changes on two clients surface a plan conflict and keep the chosen prescription', () => {
  const base = { programs: [program], activeProgramId: program.id, plan: unit, session: null, history: [], weeklyGoal: 0 };
  const local = JSON.parse(JSON.stringify(base));
  const remote = JSON.parse(JSON.stringify(base));
  local.programs[0].block.weeks[0].units[0].items[0].weight = 85;
  remote.programs[0].block.weeks[0].units[0].items[0].weight = 90;
  const comparison = compareWorkspace(base, local, remote);
  expect(comparison.find(group => group.key === 'programs')).toMatchObject({ conflict: true });
  expect(mergeWorkspace(comparison, local, remote, {})).toBe(null);
  expect(mergeWorkspace(comparison, local, remote, { programs: 'local' }).programs).toEqual(local.programs);
});

test('a concurrent schedule edit keeps the result and the original targets available', () => {
  const local = JSON.parse(JSON.stringify(program));
  local.block.weeks[0].units[0].items[0].weight = 90;
  const entry = {
    name: unit.name, programId: 'block', unitId: 'kraft', blockStart: program.block.start,
    scheduledFor: '2026-03-29', finishedAt: 100, plannedItems: [item], logs: [{ reps: 6, weight: 85 }]
  };
  expect(blockReport(local, [entry])[0].scheduled.load).toBe(800);
  local.block.weeks[0].units[0].days = [1];
  const shifted = blockReport(local, [entry]);
  expect(shifted[0].scheduled.load).toBe(900);
  expect(shifted[0].performed.load).toBe(0);
  expect(formerBlockOccurrences(local, [entry], shifted)).toEqual([
    expect.objectContaining({ date: entry.scheduledFor, unit: expect.objectContaining({ items: [item] }), result: entry })
  ]);
});

test('records versions only when a recurring calendar changes and preserves the earlier dates', () => {
  const recurring = { id: 'plan', name: 'Plan', units: [unit] };
  const first = recordRecurringCalendar([], recurring, '2026-12-01');
  expect(recordRecurringCalendar(first, recurring, '2026-12-03')).toBe(first);
  const edited = { ...recurring, units: [{ ...unit, days: [1] }] };
  const next = recordRecurringCalendar(first, edited, '2026-12-04');
  const inactive = recordRecurringCalendar(next, program, '2026-12-06');
  expect(inactive.map(version => [version.from, version.programId, version.units[0]?.days]))
    .toEqual([['2026-12-01', 'plan', [0]], ['2026-12-04', 'plan', [1]], ['2026-12-06', null, undefined]]);
});
