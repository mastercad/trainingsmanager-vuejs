const groups = [
  { key: 'plan', label: 'Freies Training', fields: ['plan'] },
  { key: 'programs', label: 'Trainingspläne und aktiver Plan', fields: ['programs', 'activeProgramId'] },
  { key: 'training', label: 'Laufendes Training und Verlauf', fields: ['session', 'history'] },
  { key: 'guidance', label: 'Begleitetes Training', fields: ['guidance'] },
  { key: 'weeklyGoal', label: 'Wochenziel', fields: ['weeklyGoal'] }
];

function comparableItem(item) {
  return [item.id, item.name, item.sets, item.reps ?? null, item.duration ?? null, item.distance ?? null, item.weight, item.rest];
}

function comparableUnit(unit) {
  return [unit.id ?? null, unit.name, unit.days ?? [], unit.items.map(comparableItem)];
}

function comparableWorkout(entry) {
  return entry && [
    entry.guided ?? false, entry.guidanceGoal ?? null, entry.feedback ?? null, entry.feedbackExercise ?? null, entry.startedAt, entry.finishedAt ?? null, Boolean(entry.incomplete), entry.unitId ?? null, entry.programId ?? null, entry.blockStart ?? null, entry.blockName ?? null, entry.scheduledFor ?? null, entry.plannedItems?.map(comparableItem) ?? null,
    entry.restUntil ?? null, entry.skipped ?? [], comparableUnit(entry),
    entry.logs.map(log => [log.slot, log.reps ?? null, log.duration ?? null, log.distance ?? null, log.weight, log.effort ?? null, log.treadmillPhases ?? []])
  ];
}

const comparableGroup = {
  plan: document => comparableUnit(document.plan),
  programs: document => [
    document.activeProgramId,
    document.programs.map(program => [program.id, program.name, program.type, program.units.map(comparableUnit),
      program.block ? [program.block.start, program.block.weeks.map(week => week.units.map(comparableUnit))] : null])
  ],
  training: document => [comparableWorkout(document.session), document.history.map(comparableWorkout)],
  guidance: ({ guidance }) => guidance
    ? [guidance.goal, guidance.experience, guidance.minutes, [...guidance.equipment].sort(), guidance.programId ?? null, guidance.place ?? null, Object.entries(guidance.choices ?? {}).sort()]
    : null,
  weeklyGoal: document => document.weeklyGoal
};

export function compareWorkspace(base, local, remote) {
  return groups.map(group => {
    const compare = comparableGroup[group.key];
    const baseline = JSON.stringify(compare(base));
    const localValue = JSON.stringify(compare(local));
    const remoteValue = JSON.stringify(compare(remote));
    const localChanged = localValue !== baseline;
    const remoteChanged = remoteValue !== baseline;
    return {
      ...group, localChanged, remoteChanged,
      conflict: localChanged && remoteChanged && localValue !== remoteValue
    };
  });
}

export function mergeWorkspace(comparison, local, remote, decisions) {
  if (comparison.some(group => group.conflict && !['local', 'remote'].includes(decisions[group.key]))) return null;
  const merged = { ...remote };
  for (const group of comparison) {
    if (group.conflict ? decisions[group.key] === 'local' : group.localChanged) {
      for (const field of group.fields) merged[field] = local[field];
    }
  }
  return merged;
}

const weekdays = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

export function describePlanChanges(before, after) {
  const messages = [];
  if (!before) return [after.name + ' angelegt'];
  for (const day of after.days ?? []) {
    if (!before.days?.includes(day)) messages.push(after.name + ' · ' + weekdays[day] + ' hinzugefügt');
  }
  for (const day of before.days ?? []) {
    if (!after.days?.includes(day)) messages.push(after.name + ' · ' + weekdays[day] + ' entfernt');
  }
  if (before.name !== after.name) messages.push('Name geändert · ' + before.name + ' → ' + after.name);
  const fields = [['duration', 'Dauer', 'Sekunden'], ['reps', 'Wiederholungen', ''], ['sets', 'Sätze', ''],
    ['weight', 'Gewicht', 'kg'], ['rest', 'Pause', 'Sekunden'], ['distance', 'Strecke', 'Meter']];
  for (const item of after.items) {
    const previous = before.items.find(candidate => candidate.id === item.id);
    if (!previous) {
      messages.push(item.name + ' hinzugefügt');
      continue;
    }
    for (const [field, label, suffix] of fields) {
      if ((previous[field] ?? null) === (item[field] ?? null)) continue;
      messages.push(item.name + ' · ' + label + ' von ' + (previous[field] ?? 'ohne Angabe') + ' auf ' +
        (item[field] ?? 'ohne Angabe') + (suffix ? ' ' + suffix : '') + ' geändert');
    }
  }
  for (const item of before.items) {
    if (!after.items.some(candidate => candidate.id === item.id)) messages.push(item.name + ' entfernt');
  }
  return messages;
}
