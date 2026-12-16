import { compareWorkspace, mergeWorkspace } from '../../shared/workspaceMerge';

const base = {
  plan: { name: 'Alter Entwurf', items: [] }, programs: [], activeProgramId: null,
  session: null, history: [], weeklyGoal: 2
};

test('retains the local draft and the independently updated server goal', () => {
  const local = { ...base, plan: { ...base.plan, name: 'Mein Entwurf' } };
  const remote = { ...base, weeklyGoal: 4 };
  const comparison = compareWorkspace(base, local, remote);
  expect(comparison.filter(group => group.conflict)).toEqual([]);
  expect(mergeWorkspace(comparison, local, remote, {})).toEqual({ ...remote, plan: local.plan });
});

test('requires a decision when the same plan group was changed on both devices', () => {
  const local = { ...base, programs: [{ id: 'local', name: 'Lokal', units: [] }], activeProgramId: 'local' };
  const remote = { ...base, programs: [{ id: 'remote', name: 'Server', units: [] }], activeProgramId: 'remote' };
  const comparison = compareWorkspace(base, local, remote);
  expect(comparison.filter(group => group.conflict).map(group => group.key)).toEqual(['programs']);
  expect(mergeWorkspace(comparison, local, remote, {})).toBeNull();
  expect(mergeWorkspace(comparison, local, remote, { programs: 'local' })).toEqual(local);
  expect(mergeWorkspace(comparison, local, remote, { programs: 'remote' })).toEqual(remote);
});

test('keeps a local change to the review period while a different field is saved elsewhere', () => {
  const initial = { ...base, performanceGoals: [{ id: 'one', name: 'Test', records: [] }] };
  const local = { ...initial, performanceGoals: [{ ...initial.performanceGoals[0], validForDays: 14 }] };
  const remote = { ...initial, weeklyGoal: 4 };
  const comparison = compareWorkspace(initial, local, remote);
  expect(mergeWorkspace(comparison, local, remote, {})).toEqual({ ...remote, performanceGoals: local.performanceGoals });
});
