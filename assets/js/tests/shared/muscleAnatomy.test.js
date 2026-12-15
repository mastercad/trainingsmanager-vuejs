import { muscleAnatomy } from '../../shared/muscleAnatomy';

test('uses the posterior atlas for muscles around the shoulder blade', () => {
  const anatomy = muscleAnatomy({ name: 'Rhomboideus major', muscleXMuscleGroups: [
    { muscleGroup: { name: 'Oberer Rücken und Schulterblatt' } }
  ] });
  expect(anatomy).toMatchObject({ side: 'posterior' });
});

test('locates legacy belly entries independently of their former classification', () => {
  expect(muscleAnatomy({ name: 'Unterer Bauch' })).toMatchObject({ side: 'anterior' });
  expect(muscleAnatomy({ name: 'Unbekannter Muskel' })).toBeNull();
});
