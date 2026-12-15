export function canUseEquipment(exercise, equipment) {
  const available = equipment instanceof Set ? equipment : new Set(equipment);
  const required = exercise.requiredEquipment ?? (['Ohne Geräte', 'Trainingsmatte'].includes(exercise.equipment) ? [] : exercise.equipment?.split(', '));
  const alternatives = exercise.alternativeEquipment ?? [];
  return !!required?.every(device => available.has(device)) && (!alternatives.length || alternatives.some(device => available.has(device)));
}

function primaryMuscles(exercise) {
  return (exercise.muscles ?? []).filter(muscle => muscle.level === 'primary').map(muscle => muscle.id);
}

export function equipmentAlternatives(exercise, catalog) {
  if (!exercise.movement || exercise.movement === 'mobility') return [];
  const targetMuscles = new Set(primaryMuscles(exercise));
  if (!targetMuscles.size) return [];
  const originalEquipment = [...(exercise.requiredEquipment ?? [exercise.equipment]), ...(exercise.alternativeEquipment ?? [])];
  return catalog.filter(candidate =>
    candidate.id !== exercise.id && candidate.selectable !== false && candidate.movement === exercise.movement
    && candidate.equipment !== 'Keine Angabe'
    && (candidate.requiredEquipment ?? [candidate.equipment]).every(device => !originalEquipment.includes(device))
    && (!candidate.alternativeEquipment?.length || candidate.alternativeEquipment.some(device => !originalEquipment.includes(device)))
    && primaryMuscles(candidate).some(id => targetMuscles.has(id))
  ).slice(0, 3);
}
