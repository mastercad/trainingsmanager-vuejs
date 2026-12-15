import { isTreadmill, workoutStartCue } from './treadmill';

const instructionPreview = /^\/images\/content\/instructions\/[a-z0-9-]+\/01-start\.webp$/;

export function exercisePreview(exercise) {
  const path = exercise.previewPicturePath;
  if (!path) return '';
  if (instructionPreview.test(path)) return path;
  return '/images/content/dynamic/exercises/' + exercise.id + '/' + encodeURIComponent(path);
}

export function devicePreview(device) {
  const path = device.previewPicturePath;
  if (!path) return '';
  if (instructionPreview.test(path)) return path;
  return '/images/content/dynamic/devices/' + device.id + '/' + encodeURIComponent(path);
}

const startingPositions = {
  'horizontal-pull': 'Fasse den Griff. Richte den Oberkörper wie im ersten Bild aus, bevor du ziehst.',
  'horizontal-push': 'Setze Hände und Füße wie im ersten Bild auf. Richte die Ausgangsposition vor der ersten Wiederholung ein.',
  'vertical-pull': 'Fasse den Griff oder die Stange in der gezeigten Position und nimm die Ausgangsstellung ein.',
  'vertical-push': 'Bringe Hände und gegebenenfalls das Gewicht auf die im Bild gezeigte Höhe.',
  'knee-dominant': 'Stelle deine Füße wie im ersten Bild auf und halte die Position kurz stabil.',
  'hip-dominant': 'Richte deine Füße und die Hüftposition nach dem ersten Bild aus, bevor du mit der Bewegung beginnst.'
};

export function exerciseSteps(exercise) {
  const path = exercise.previewPicturePath;
  if (!instructionPreview.test(path)) return [];
  const folder = path.slice(0, path.lastIndexOf('/') + 1);
  const duration = /(?:Isometrie|Ausdauer|Mobilität|Dehnung|Dehnen|Atmung)/.test(exercise.style ?? '');
  const treadmill = isTreadmill(exercise);
  const start = treadmill ? workoutStartCue(exercise) : startingPositions[exercise.movement] ?? 'Orientiere dich an der Ausgangsposition im ersten Bild.';

  return [
    { src: path, caption: 'Ausgangsposition', instruction: start },
    { src: folder + '02-movement.webp', caption: 'Bewegung', instruction: exercise.description?.trim() || 'Führe die Bewegung wie im mittleren Bild aus.' },
    {
      src: folder + '03-return.webp', caption: 'Abschluss',
      instruction: treadmill ? 'Beende den Durchgang am Laufband. Notiere danach Dauer und eventuelle Änderungen am Gerät.' : duration
        ? 'Löse die Haltung oder beende den Durchgang kontrolliert.'
        : 'Kehre kontrolliert in die Ausgangsposition zurück und richte dich für die nächste Wiederholung aus.'
    }
  ];
}
