import { treadmillStart, validTreadmillPhases, workoutStartCue } from '../../shared/treadmill';

it('reads numeric treadmill presets and leaves descriptive legacy values blank', () => {
  expect(treadmillStart({ requiredEquipment: ['Laufband'], deviceSettings: [
    { device: 'Laufband', name: 'Geschwindigkeit (km/h)', value: '3,5' },
    { device: 'Laufband', name: 'Steigung (%)', value: 'simulierter Anstieg' }
  ] })).toEqual({ speed: 3.5, incline: null });
});

it('rejects duplicate offsets, changes outside the actual duration and missing speed', () => {
  const start = { at: 0, speed: 3, incline: 0 };
  expect(validTreadmillPhases([start, { at: 20, speed: 4, incline: 1 }], 30)).toBe(true);
  for (const phase of [{ at: 0, speed: 3 }, { at: 30, speed: 4 }, { at: 10, speed: '' }]) {
    expect(validTreadmillPhases([start, phase], 30)).toBe(false);
  }
  expect(validTreadmillPhases([], 30)).toBe(true);
});

it('gives a specific instruction for treadmill use and preserves the actual description for bodyweight exercise', () => {
  expect(workoutStartCue({ requiredEquipment: ['Laufband'] })).toContain('Laufband');
  expect(workoutStartCue({ requiredEquipment: [], description: 'Stell dich vor die Wand.' })).toBe('Stell dich vor die Wand.');
});

it('uses optional administrator presets in a new plan and falls back on legacy prose', () => {
  const { planItem } = require('../../shared/workoutPlans');
  expect(planItem({ measurement: 'cardio', startParameters: {
    Sätze: '1', 'Dauer (s)': '85', 'Satzpause (s)': 'individuell', 'Distanz (m)': '70,5'
  } })).toMatchObject({ sets: 1, duration: 85, rest: 60, distance: 70.5 });
  expect(planItem({ startParameters: {
    Sätze: '2,5', Wiederholungen: '6', 'Zusatzgewicht (kg)': '4,5', 'Satzpause (s)': '0'
  } })).toMatchObject({ sets: 2, reps: 6, weight: 4.5, rest: 0 });
});

it('takes the planned setting over the catalogue hint and accepts incline without an invented speed', () => {
  const exercise = { deviceSettings: [
    { id: '18:22', device: 'Laufband', name: 'Steigung (%)', value: 'modellabhängig' }
  ] };
  const start = treadmillStart(exercise, { '18:22': 4 });
  expect(start).toEqual({ speed: null, incline: 4 });
  expect(validTreadmillPhases([{ at: 0, ...start }], 900)).toBe(true);
  expect(validTreadmillPhases([{ at: 0, speed: null, incline: null }], 900)).toBe(false);
});
