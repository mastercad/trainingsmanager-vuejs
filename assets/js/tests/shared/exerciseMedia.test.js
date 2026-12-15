import { devicePreview, exercisePreview, exerciseSteps } from '../../shared/exerciseMedia';

it('keeps existing uploaded filenames in the exercise media folder', () => {
  const exercise = { id: 21, previewPicturePath: 'Bild 1.jpg' };
  expect(exercisePreview(exercise)).toBe('/images/content/dynamic/exercises/21/Bild%201.jpg');
  expect(exerciseSteps(exercise)).toEqual([]);
});

it('derives ordered instruction frames from the exercise’s stored preview path', () => {
  const exercise = { id: 21, previewPicturePath: '/images/content/instructions/uebung/01-start.webp' };
  expect(exercisePreview(exercise)).toBe(exercise.previewPicturePath);
  expect(exerciseSteps(exercise).map(step => step.src)).toEqual([
    exercise.previewPicturePath,
    '/images/content/instructions/uebung/02-movement.webp',
    '/images/content/instructions/uebung/03-return.webp'
  ]);
});

it('does not interpret arbitrary paths as an instruction sequence', () => {
  expect(exerciseSteps({ previewPicturePath: '/images/content/instructions/../01-start.webp' })).toEqual([]);
  expect(exercisePreview({ id: 3, previewPicturePath: '' })).toBe('');
});

it('renders a linked usage photo as the device preview and supports older device uploads', () => {
  const picture = '/images/content/instructions/schlingentrainer/01-start.webp';
  expect(devicePreview({ id: 21, previewPicturePath: picture })).toBe(picture);
  expect(devicePreview({ id: 21, previewPicturePath: 'Bild 1.jpg' })).toBe('/images/content/dynamic/devices/21/Bild%201.jpg');
});

it('shows understandable instructions for each phase of a photographed exercise', () => {
  const exercise = {
    name: 'Kabelrudern sitzend', movement: 'horizontal-pull',
    previewPicturePath: '/images/content/instructions/kabelrudern-sitzend/01-start.webp',
    description: 'Den Griff zum unteren Brustkorb ziehen.',
    specialFeatures: 'Den Oberkörper während des Zugs ruhig halten.'
  };
  const phases = exerciseSteps(exercise);
  expect(phases[0].instruction).toContain('Griff');
  expect(phases[1].instruction).toBe(exercise.description);
  expect(phases[2].instruction).toContain('zurück');
});
