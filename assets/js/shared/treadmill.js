export function isTreadmill(exercise) {
  return exercise?.requiredEquipment?.includes('Laufband') === true;
}

export function numericPreset(value, min, max) {
  const normalized = String(value ?? '').trim().replace(',', '.');
  if (!/^[-+]?\d+(?:\.\d+)?$/.test(normalized)) return null;
  const number = Number(normalized);
  return number >= min && number <= max ? number : null;
}

export function treadmillStart(exercise, targets = {}) {
  const settings = exercise?.deviceSettings ?? [];
  const value = name => {
    const option = settings.find(setting => setting.device === 'Laufband' && setting.name === name);
    return targets[option?.id] ?? option?.value;
  };
  return {
    speed: numericPreset(value('Geschwindigkeit (km/h)'), 0, 100),
    incline: numericPreset(value('Steigung (%)'), -100, 100)
  };
}

export function validTreadmillPhases(phases, duration) {
  return phases.length <= 60 && phases.every((phase, index) =>
    Number.isInteger(phase.at) && phase.at < duration &&
    (index === 0 ? phase.at === 0 : phase.at > phases[index - 1].at) &&
    (phase.speed != null || phase.incline != null) &&
    (phase.speed == null || (Number.isFinite(phase.speed) && phase.speed >= 0 && phase.speed <= 100)) &&
    (phase.incline == null || (Number.isFinite(phase.incline) && phase.incline >= -100 && phase.incline <= 100))
  );
}

export function workoutStartCue(exercise) {
  if (isTreadmill(exercise)) return 'Mach dich mit der Stopptaste am Laufband vertraut. Befestige den Sicherheitsclip, falls dein Laufband einen hat.';
  return exercise?.description?.trim() || '';
}
