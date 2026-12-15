import { weeklyReview } from '../../shared/workoutPlans';

it('lists every day, exercise and duration, including collisions, rest days and empty schedules', () => {
  const bike = { id: 'bike', name: 'Fahrrad', sets: 1, duration: 120, rest: 0 };
  const walk = { id: 'walk', name: 'Gehen', sets: 1, duration: 60, rest: 0 };
  const week = weeklyReview([
    { id: 'a', name: 'Rad', days: [1, 3], items: [bike] },
    { id: 'b', name: 'Draußen', days: [1], items: [walk] },
    { id: 'c', name: 'Noch offen', days: [], items: [] }
  ]);
  expect(week).toHaveLength(7);
  expect(week[0]).toMatchObject({ label: 'Montag', overlap: true, minutes: 3,
    units: [{ name: 'Rad', minutes: 2, items: [bike] }, { name: 'Draußen', minutes: 1, items: [walk] }] });
  expect(week[1]).toMatchObject({ label: 'Dienstag', minutes: 0, units: [], overlap: false });
  expect(week[2]).toMatchObject({ label: 'Mittwoch', minutes: 2, overlap: false });
});
