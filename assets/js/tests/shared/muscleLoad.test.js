import { opposingExerciseSuggestions, summarizeMuscleLoad } from '../../shared/muscleLoad';

const row = { id: 'row', name: 'Rudern', sets: 3 };
const press = { id: 'press', name: 'Drücken', sets: 2 };
const movementPair = {
  first: 'horizontal-push', second: 'horizontal-pull', label: 'Horizontales Drücken und Ziehen',
  firstLabel: 'Drücken', secondLabel: 'Ziehen'
};
const profile = {
  row: { movement: 'horizontal-pull', movementPair, muscles: [{ id: 1, name: 'Breiter Rücken', level: 'primary' }] },
  press: { movement: 'horizontal-push', movementPair, muscles: [{ id: 2, name: 'Brust', level: 'primary' }] }
};

test('counts strong overlap only across different exercises and reports opposing movement separately', () => {
  const result = summarizeMuscleLoad([row, { ...row, id: 'row2', sets: 2 }, press], { ...profile, row2: profile.row });
  expect(result.overlap).toEqual([{ name: 'Breiter Rücken', sets: 5, exercises: ['Rudern', 'Rudern'] }]);
  expect(result.balance).toMatchObject([{ key: 'horizontal-push', label: 'Horizontales Drücken und Ziehen', first: 2, second: 5 }]);
  expect(summarizeMuscleLoad([row], profile).overlap).toEqual([]);
});

test('flags missing data and keeps severe overlap separate from stabilizing work', () => {
  const result = summarizeMuscleLoad([row, { id: 'unknown', name: 'Unbekannt', sets: 3 }, press], {
    ...profile,
    press: { ...profile.press, muscles: [{ id: 1, name: 'Breiter Rücken', level: 'stabilizing' }] }
  });
  expect(result.unknown).toEqual(['Unbekannt']);
  expect(result.overlap).toEqual([]);
});

test('shows missing opposing movements and skips invalid set counts', () => {
  const result = summarizeMuscleLoad([row, { ...press, sets: '' }], profile);
  expect(result.balance[0]).toMatchObject({ first: 0, second: 3 });
});

test('does not count explicit mobility work as a missing strength rating', () => {
  const result = summarizeMuscleLoad([row, { id: 'stretch', name: 'Dehnung', sets: 2 }], {
    ...profile,
    stretch: { movement: 'mobility', muscles: [] }
  });
  expect(result.unknown).toEqual([]);
  expect(result.balance[0]).toMatchObject({ first: 0, second: 3 });
});

test('suggests a published opposing movement using available equipment without repeating a planned exercise', () => {
  const candidates = {
    ...profile,
    easier: { id: 'easier', name: 'Liegestütz', movement: 'horizontal-push', requiredEquipment: [], equipment: 'Ohne Geräte' },
    unavailable: { id: 'unavailable', name: 'Brustpresse', movement: 'horizontal-push', requiredEquipment: ['Brustpresse'], equipment: 'Brustpresse' },
    hidden: { id: 'hidden', name: 'Entwurf', movement: 'horizontal-push', requiredEquipment: [], equipment: 'Ohne Geräte', selectable: false }
  };
  const pair = summarizeMuscleLoad([row], candidates).balance[0];
  expect(opposingExerciseSuggestions(pair, [row], candidates).map(exercise => exercise.name)).toEqual(['Liegestütz']);
});

test('does not suggest an opposing exercise when planned counts match', () => {
  const items = [row, { ...press, sets: 3 }];
  const pair = summarizeMuscleLoad(items, profile).balance[0];
  expect(opposingExerciseSuggestions(pair, items, profile)).toEqual([]);
});

test('names the exercises behind the explanation and leaves cardio and breathing out of the strength comparison', () => {
  const result = summarizeMuscleLoad([row, { id: 'bike', name: 'Air Bike', sets: 2 }, { id: 'breath', name: 'Bauchatmung', sets: 1 }], {
    ...profile,
    bike: { measurement: 'cardio' },
    breath: { style: 'Atmung, Mobilität' }
  });
  expect(result.balance[0].secondExercises).toEqual(['Rudern']);
  expect(result.otherActivities).toEqual(['Air Bike', 'Bauchatmung']);
  expect(result.unknownMovements).toEqual([]);
});

test('uses movement names and counterparts supplied by the catalogue', () => {
  const result = summarizeMuscleLoad([row], {
    row: {
      movement: 'custom-b', movementLabel: 'Neues Ziehen', muscles: [],
      movementPair: { first: 'custom-a', second: 'custom-b', label: 'Neues Paar', firstLabel: 'Neues Drücken', secondLabel: 'Neues Ziehen' }
    }
  });
  expect(result.balance[0]).toMatchObject({ label: 'Neues Paar', first: 0, second: 3 });
  expect(result.movementDistribution[0]).toMatchObject({ label: 'Neues Ziehen', sets: 3 });
});
