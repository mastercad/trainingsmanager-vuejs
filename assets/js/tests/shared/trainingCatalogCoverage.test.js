import { fitsTrainingUnit, planGoalOptions, suggestionPool, suggestedExercises } from '../../shared/workoutPlans';
import original from '../../../../src/DataFixtures/training-catalogue.json';
import additions from '../../../../src/DataFixtures/training-exercise-additions.json';
import prescriptions from '../../../../src/DataFixtures/training-prescriptions.json';
import goalAliases from '../../../../src/DataFixtures/training-goal-presets.json';

const muscleGroups = new Map(original.muscle_groups.map(group => [group.seo_link, group.name]));
const areas = new Map(original.muscle_x_muscle_group.map(link => [link.muscle, muscleGroups.get(link.muscle_group)]));
const equipmentNames = new Map([...original.devices, ...additions.devices].map(device => [device.seo_link, device.name]));

function catalog(withAdditions) {
  const muscles = [...original.exercise_x_muscle, ...(withAdditions ? additions.exercise_x_muscle : [])];
  const devices = [...original.exercise_x_device, ...(withAdditions ? additions.exercise_x_device : [])];
  const types = [...original.exercise_x_exercise_type, ...(withAdditions ? additions.exercise_x_exercise_type : [])];
  return [...original.exercises, ...(withAdditions ? additions.exercises : [])].filter(exercise => exercise.catalog_selectable)
    .map(exercise => {
      const slug = exercise.seo_link;
      const goalPresets = { ...(exercise.prescriptions ?? prescriptions[slug]) };
      for (const [id, { sourcePreset, label }] of Object.entries(goalAliases)) {
        if (goalPresets[sourcePreset]) goalPresets[id] = { ...goalPresets[sourcePreset], label };
      }
      const links = devices.filter(link => link.exercise === slug);
      const required = links.filter(link => !link.optional_equipment && !link.alternative_equipment);
      const equipmentFree = types.some(link => link.exercise === slug && ['Eigengewicht', 'Calisthenics'].includes(link.exercise_type));
      return {
        id: slug,
        area: [...new Set(muscles.filter(link => link.exercise === slug).map(link => areas.get(link.muscle)))].join(', '),
        movement: exercise.movement_pattern,
        equipment: links.length ? 'Geräte hinterlegt' : equipmentFree ? 'Ohne Geräte' : 'Keine Angabe',
        requiredEquipment: required.map(link => equipmentNames.get(link.device)),
        alternativeEquipment: devices.filter(link => link.exercise === slug && link.alternative_equipment).map(link => equipmentNames.get(link.device)),
        prescriptions: goalPresets
      };
    });
}

const home = ['Trainingsmatte', 'Stabiler Stuhl'];
const weights = [...home, 'Kurzhantel', 'Langhantel', 'Flachbank', 'Widerstandsband', 'Kabelzug', 'Klimmzugstange'];
const available = catalog(true);
const originalCatalog = catalog(false);

const matrix = [
  ['Dehnen · Atemmuskulatur · ohne Geräte', 'stretch', 'Atemmuskulatur', [], 3],
  ['Dehnen · Atemmuskulatur · zu Hause', 'stretch', 'Atemmuskulatur', home, 4],
  ['Dehnen · Oberkörper · zu Hause', 'stretch', 'Oberkörper', home, 6],
  ['Dehnen · Unterkörper · zu Hause', 'stretch', 'Unterkörper', home, 7],
  ['Dehnen · Rumpf · zu Hause', 'stretch', 'Rumpf', home, 3],
  ['Beweglichkeit · Atemmuskulatur', 'mobility', 'Atemmuskulatur', home, 3],
  ['Beweglichkeit · Oberkörper', 'mobility', 'Oberkörper', home, 3],
  ['Beweglichkeit · Unterkörper', 'mobility', 'Unterkörper', home, 3],
  ['Beweglichkeit · Rumpf', 'mobility', 'Rumpf', home, 3],
  ['Gleichgewicht · ohne Geräte', 'balance', 'Ganzkörper', [], 4],
  ['Ausdauer · ohne Geräte', 'endurance', 'Ganzkörper', [], 3],
  ['Ausdauer · mit Rad, Becken und Ergometern', 'endurance', 'Ganzkörper',
    ['Fahrrad', 'Schwimmbecken', 'Fahrradergometer', 'Laufband', 'Ruderergometer', 'Crosstrainer'], 7],
  ['Regelmäßig bewegen · ohne Geräte', 'activity', 'Ganzkörper', [], 3],
  ['Gewicht reduzieren · ohne Geräte', 'weight-loss', 'Ganzkörper', [], 3],
  ['Kraft · Oberkörper · Geräte wählbar', 'strength', 'Oberkörper', weights, 6],
  ['Kraft · Unterkörper · Geräte wählbar', 'strength', 'Unterkörper', weights, 6],
  ['Kraft · Rumpf · ohne Geräte', 'strength', 'Rumpf', [], 3],
  ['Kraftausdauer · Ganzkörper · Geräte wählbar', 'muscular-endurance', 'Ganzkörper', weights, 6],
  ['Muskelaufbau · Drücken', 'hypertrophy', 'Drücken', weights, 4],
  ['Muskelaufbau · Ziehen', 'hypertrophy', 'Ziehen', weights, 4],
  ['Gewicht zulegen · Ganzkörper', 'weight-gain', 'Ganzkörper', weights, 6],
  ['Schnellkraft · Unterkörper', 'power', 'Unterkörper', [], 3],
  ['Schnellkraft · Oberkörper mit Medizinball', 'power', 'Oberkörper', ['Medizinball'], 2],
  ['Schnellkraft · Rumpf mit Ball', 'power', 'Rumpf', ['Medizinball', 'Slam Ball', 'Trainingsmatte'], 3],
  ['Technik · ohne Geräte', 'technique', 'Ganzkörper', [], 5]
];

test.each(matrix)('%s hat nutzbare Übungen sowie eine Vorschau', (_, prescriptionGoal, goal, equipment, minimum) => {
  const settings = { prescriptionGoal, goal, equipment };
  expect(suggestionPool(available, settings).length).toBeGreaterThanOrEqual(minimum);
  expect(suggestedExercises(available, { ...settings, minutes: 45 })).not.toHaveLength(0);
});

test('supplementary records preserve stable catalogue identities', () => {
  expect(available).toHaveLength(originalCatalog.length + additions.exercises.length);
  expect(new Set(available.map(exercise => exercise.id)).size).toBe(available.length);
});

if (process.env.PRINT_TRAINING_COVERAGE === '1') {
  const rows = matrix.map(([label, prescriptionGoal, goal, equipment, minimum]) => {
    const settings = { prescriptionGoal, goal, equipment };
    return '| ' + [label, equipment.join(', ') || 'Ohne zusätzliche Geräte', suggestionPool(originalCatalog, settings).length,
      suggestionPool(available, settings).length, minimum].join(' | ') + ' |';
  });
  const allGoals = planGoalOptions(available).map(([goal]) => goal);
  const allAreas = [...new Set(available.flatMap(exercise => exercise.area.split(', ')).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de'));
  const detail = [
    '| Trainingsbereich | ' + allGoals.join(' | ') + ' |',
    '|---|' + allGoals.map(() => '---:').join('|') + '|',
    ...allAreas.map(area => '| ' + [area, ...allGoals.map(goal => available.filter(exercise => fitsTrainingUnit(exercise, area, goal)).length)].join(' | ') + ' |')
  ];
  process.stdout.write(rows.join('\n') + '\n\n## Ziel und Trainingsbereich\n\n');
  process.stdout.write('Die zweite Matrix zählt alle veröffentlichten Übungen mit einer Zielvorgabe, unabhängig von der verfügbaren Ausrüstung. Eine Null kennzeichnet eine Kataloglücke für genau diese Kombination.\n\n');
  process.stdout.write(detail.join('\n') + '\n');
}
