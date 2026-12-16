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

it('requires the catalogued minimum for a continuous endurance proposal and uses the selected goal', () => {
  const bike = {
    id: 'cycling', name: 'Rad', beginnerGoal: 'endurance', measurement: 'cardio', requiredEquipment: [],
    prescriptions: { activity: { duration: 900, minimumDuration: 900, sets: 1, rest: 0 },
      endurance: { duration: 1800, minimumDuration: 900, sets: 1, rest: 0 } }
  };
  const propose = (goal, minutes, experience = 'returning') => beginnerSession([bike], { goal, minutes, experience, equipment: [] });
  expect(propose('endurance', 10).items).toEqual([]);
  expect(propose('endurance', 30).items[0].duration).toBe(1800);
  expect(propose('endurance', 30, 'first').items[0].duration).toBe(900);
  expect(propose('activity', 30).items[0].duration).toBe(900);
});

it('leaves the preview empty when the only suggested exercise was deliberately skipped', () => {
  const walk = {
    id: 'walk', name: 'Gehen', beginnerGoal: 'endurance', measurement: 'cardio', requiredEquipment: [],
    prescriptions: { endurance: { duration: 900, minimumDuration: 900, sets: 1, rest: 0 } }
  };
  const dance = { ...walk, id: 'dance', name: 'Tanzen' };
  const options = { goal: 'endurance', minutes: 15, equipment: [] };
  expect(beginnerSession([walk, dance], options).items.map(item => item.id)).toEqual(['walk']);
  expect(beginnerSession([walk, dance], { ...options, choices: { walk: 'skip' } }).items).toEqual([]);
});

it('uses distinct exercise profiles for losing and gaining weight', () => {
  const prep = { id: 'mobilise', beginnerGoal: 'mobility', requiredEquipment: [], measurement: 'time',
    prescriptions: { activity: { duration: 20, sets: 1, rest: 0 } } };
  const walk = { id: 'walk', beginnerGoal: 'endurance', requiredEquipment: [], measurement: 'cardio',
    prescriptions: { 'weight-loss': { duration: 1800, minimumDuration: 900, sets: 1, rest: 0 } } };
  const push = { id: 'push', beginnerGoal: 'strength', requiredEquipment: [],
    prescriptions: { 'weight-gain': { reps: 8, sets: 2, rest: 60 } } };
  const options = { minutes: 15, equipment: [] };
  expect(beginnerSession([prep, walk, push], { ...options, goal: 'weight-loss' }).items.map(item => item.id)).toEqual(['walk']);
  expect(beginnerSession([prep, walk, push], { ...options, goal: 'weight-gain' }).items.map(item => item.id)).toEqual(['push']);
});

it('replaces an exercise only on request and keeps it when the alternative needs unavailable equipment', () => {
  const walk = {
    id: 'walk', name: 'Gehen', beginnerGoal: 'endurance', measurement: 'cardio', requiredEquipment: [],
    prescriptions: { endurance: { duration: 900, minimumDuration: 900, sets: 1, rest: 0 } }
  };
  const bike = { ...walk, id: 'bike', name: 'Ergometer', requiredEquipment: ['Fahrradergometer'] };
  const dance = { ...walk, id: 'dance', name: 'Tanzen' };
  const options = { goal: 'endurance', minutes: 15, equipment: [] };
  const propose = choices => beginnerSession([walk, bike, dance], { ...options, choices }).items;
  expect(propose({ walk: 'bike' })).toMatchObject([{ id: 'walk', originalExercise: 'walk' }]);
  expect(propose({ walk: 'dance' })).toMatchObject([{ id: 'dance', originalExercise: 'walk' }]);
  expect(propose({})).toMatchObject([{ id: 'walk', originalExercise: 'walk' }]);
});

it('keeps a previously chosen short duration when preparing another workout', () => {
  const bike = {
    id: 'cycling', name: 'Rad', beginnerGoal: 'endurance', measurement: 'cardio', requiredEquipment: [],
    prescriptions: { endurance: { duration: 1800, minimumDuration: 900, sets: 1, rest: 0 } }
  };
  const proposal = beginnerSession([bike], { goal: 'endurance', minutes: 15, equipment: [], experience: 'first' },
    { feedback: 'good', items: [{ id: bike.id, duration: 30 }] });
  expect(proposal.items[0].duration).toBe(30);
});
