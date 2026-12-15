function words(value) {
  return value.toLocaleLowerCase('de')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/([aou])e/g, '$1')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

export function filterNames(value) {
  return value?.split(',').map(name => name.trim()).filter(Boolean) ?? [];
}

export function matchesSearch(text, query) {
  const searchable = words(text);
  return words(query).every(term => searchable.some(word => word.includes(term)));
}

export function exerciseFilterOptions(exercises, field, fallback) {
  const names = exercises.flatMap(exercise => filterNames(exercise[field]));
  return [...new Set(names)].filter(name => name !== fallback).sort((a, b) => a.localeCompare(b, 'de'));
}

const goalFilters = {
  home: exercise => ['Ohne Geräte', 'Trainingsmatte'].includes(exercise.equipment),
  equipmentFree: exercise => Array.isArray(exercise.requiredEquipment) ? exercise.requiredEquipment.length === 0 && !exercise.alternativeEquipment?.length : ['Ohne Geräte', 'Trainingsmatte'].includes(exercise.equipment),
  standing: exercise => exercise.setupPosition === 'standing',
  easier: exercise => Boolean(exercise.easierVariant),
  dumbbell: exercise => filterNames(exercise.equipment).includes('Kurzhantel'),
  back: exercise => matchesSearch(exercise.area || '', 'Rücken'),
  mobility: exercise => filterNames(exercise.style).some(name => ['Mobilität', 'Dehnung', 'Dehnen'].includes(name))
};

export function matchesExerciseGoal(exercise, goal) {
  return goalFilters[goal]?.(exercise) ?? true;
}

export function matchesExercise(exercise, { query = '', area, equipment, style }) {
  const searchable = [
    exercise.name, exercise.area, exercise.equipment, exercise.style, ...(exercise.aliases ?? [])
  ].filter(Boolean).join(' ');

  return matchesSearch(searchable, query)
    && (!area || filterNames(exercise.area).includes(area))
    && (!equipment || filterNames(exercise.equipment).includes(equipment))
    && (!style || filterNames(exercise.style).includes(style));
}
