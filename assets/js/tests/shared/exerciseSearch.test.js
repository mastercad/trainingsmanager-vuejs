import { matchesExercise, matchesExerciseGoal } from '../../shared/exerciseSearch';

const exercise = {
  name: 'Kurzhantelrudern', equipment: 'Flachbank, Kurzhantel', area: 'Breiter Rücken, Oberarmbeuger', style: 'Krafttraining'
};

it('recognizes individual equipment and muscle names in an exercise with multiple associations', () => {
  expect(matchesExercise(exercise, { equipment: 'Kurzhantel' })).toBe(true);
  expect(matchesExercise(exercise, { area: 'Breiter Rücken' })).toBe(true);
  expect(matchesExercise(exercise, { area: 'Brust' })).toBe(false);
  expect(matchesExerciseGoal(exercise, 'dumbbell')).toBe(true);
  expect(matchesExerciseGoal(exercise, 'back')).toBe(true);
  expect(matchesExerciseGoal(exercise, 'home')).toBe(false);
});

it('treats a mat as optional for the home entry and recognizes mobility terms', () => {
  expect(matchesExerciseGoal({ equipment: 'Trainingsmatte', style: 'Eigengewicht' }, 'home')).toBe(true);
  expect(matchesExerciseGoal({ equipment: 'Keine Angabe' }, 'home')).toBe(false);
  expect(matchesExerciseGoal({ equipment: 'Trainingsmatte', style: 'Dehnung, Mobilität' }, 'mobility')).toBe(true);
  expect(matchesExerciseGoal(exercise, 'mobility')).toBe(false);
});
