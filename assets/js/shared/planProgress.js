export function entriesForProgram(history, programId) {
  return programId ? history.filter(entry => entry.programId === programId) : history;
}

export function exercisesInProgram(program) {
  const units = program?.block ? program.block.weeks.flatMap(week => week.units) : program?.units ?? [];
  return [...new Map(units.flatMap(unit => unit.items).map(exercise => [exercise.id, exercise])).values()];
}

export function exercisePurpose(exercise, profile) {
  const label = profile?.movementLabel || exercise?.movementLabel;
  return exercise?.trainingPurpose || (label ? 'Du übst dieses Bewegungsmuster · ' + label : '');
}

export function exerciseReplacements(entry) {
  const loggedIndices = new Set(entry.logs.map(log => Number(log.slot?.split(':')[0])));
  return (entry.plannedItems ?? []).flatMap((planned, index) => {
    const actual = entry.items?.[index];
    return actual && planned.id !== actual.id && loggedIndices.has(index)
      ? [{ index, planned, actual }] : [];
  });
}
