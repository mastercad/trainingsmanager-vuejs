import { prescriptionErrors } from '../../shared/workoutPlans';
import { compareWorkspace, describePlanChanges } from '../../shared/workspaceMerge';

const item = { id: 'catalog-1', name: 'Gehen', sets: 1, duration: 120, reps: null, weight: 0, rest: 0 };
const unit = { id: 'first', name: 'Gehtraining', items: [item], days: [1] };
const base = { plan: unit, session: null, history: [], programs: [], activeProgramId: null, weeklyGoal: 0, guidance: null };
it('points to every invalid training field and accepts a zero-length pause', () => {
  expect(Object.keys(prescriptionErrors({ ...item, sets: 0, duration: '', rest: -1 }))).toEqual(['sets', 'duration', 'rest']);
  expect(prescriptionErrors(item)).toEqual({});
});
it('explains changed training days and changed exercise duration', () => {
  const change = { ...unit, days: [1, 2], items: [{ ...item, duration: 180 }] };
  expect(describePlanChanges(unit, change)).toEqual(['Gehtraining · Dienstag hinzugefügt', 'Gehen · Dauer von 120 auf 180 Sekunden geändert']);
});
it('recognizes conflicting choices and treadmill settings across devices', () => {
  const local = { ...base, guidance: { goal: 'strength', equipment: [], choices: { 'catalog-1': 'skip' } } };
  const remote = { ...base, guidance: { goal: 'strength', equipment: [], choices: { 'catalog-1': 'catalog-4' } } };
  expect(compareWorkspace(base, local, remote).find(group => group.key === 'guidance').conflict).toBe(true);
  const withSpeed = speed => ({ ...base, session: { ...unit, logs: [{ slot: '0:1', treadmillPhases: [{ at: 0, speed }] }] } });
  expect(compareWorkspace(withSpeed(2), withSpeed(3), withSpeed(4)).find(group => group.key === 'training').conflict).toBe(true);
});
