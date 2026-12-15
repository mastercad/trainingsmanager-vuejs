import { beginnerSession, nextPractice } from '../../shared/beginnerGuidance';

const catalogue = [
  { id: 'hard', name: 'Klimmzug', beginnerGoal: null, requiredEquipment: [], measurement: null },
  { id: 'a', name: 'Kniebeuge', beginnerGoal: 'strength', requiredEquipment: [], measurement: null },
  { id: 'b', name: 'Geräteübung', beginnerGoal: 'strength', requiredEquipment: ['Gerät'], measurement: null },
  { id: 'c', name: 'Mobilisieren', beginnerGoal: 'mobility', requiredEquipment: [], measurement: 'time' }
];

it('uses only reviewed entries for the chosen goal and excludes unavailable equipment', () => {
  const session = beginnerSession(catalogue, { goal: 'strength', equipment: [], minutes: 10 });
  expect(session.items.map(item => item.id)).toEqual(['a']);
  expect(session.items[0]).toMatchObject({ sets: 1, reps: 5 });
});

it('does not silently substitute a different goal if nothing matches', () => {
  expect(beginnerSession(catalogue, { goal: 'endurance', equipment: [], minutes: 10 }).items).toEqual([]);
});

it('responds to uncertainty without increasing demands', () => {
  expect(nextPractice({ feedback: 'unsure' })).toBe('practice');
  expect(nextPractice({ feedback: 'hard' })).toBe('shorter');
  expect(nextPractice({ feedback: 'good', incomplete: true })).toBe('shorter');
  expect(nextPractice({ feedback: 'good', incomplete: false })).toBe('repeat');
});

it('only offers a small progression after two equally configured completed sessions', () => {
  const item = { id: 'a', sets: 1, reps: 5 };
  const entry = { guided: true, feedback: 'good', guidanceGoal: 'strength', incomplete: false, items: [item] };
  expect(nextPractice(entry, { ...entry })).toBe('build');
  expect(nextPractice(entry, { ...entry, items: [{ ...item, reps: 4 }] })).toBe('repeat');
  expect(nextPractice(entry, { ...entry, incomplete: true })).toBe('repeat');

  const settings = { goal: 'strength', equipment: [], minutes: 10 };
  expect(beginnerSession(catalogue, settings, entry).items[0].reps).toBe(5);
  expect(beginnerSession(catalogue, settings, entry, 'a').items[0].reps).toBe(6);
});

it('uses a gentler starting target for someone training for the first time', () => {
  const settings = { goal: 'strength', equipment: [], minutes: 5 };
  expect(beginnerSession(catalogue, { ...settings, experience: 'first' }).items[0].reps).toBe(5);
  expect(beginnerSession(catalogue, { ...settings, experience: 'returning' }).items[0].reps).toBe(6);
});

it('offers everyday activity, stretching and a named goal without treating every goal as distance or strength', () => {
  const fixtures = [
    { ...catalogue[0], id: 'walk', beginnerGoal: 'endurance', measurement: 'cardio' },
    { ...catalogue[0], id: 'stretch', description: 'Die Ausgangsposition am Bild prüfen.', style: 'Dehnung', measurement: 'time' },
    { ...catalogue[2], id: 'stretch-machine', description: 'Position einstellen.', style: 'Dehnen', measurement: 'time' }
  ];
  const settings = { equipment: [], minutes: 10, experience: 'first', place: 'home' };
  expect(beginnerSession(fixtures, { ...settings, goal: 'stretch' }).items.map(item => item.id)).toEqual(['stretch']);
  expect(beginnerSession(fixtures, { ...settings, goal: 'weight' }).items.map(item => item.id)).toEqual(['walk']);
  expect(beginnerSession(fixtures, { ...settings, goal: 'custom', focus: 'stretch', objective: 'Beweglich für mein Hobby' }))
    .toMatchObject({ name: 'Beweglich für mein Hobby', items: [{ id: 'stretch' }] });
});
