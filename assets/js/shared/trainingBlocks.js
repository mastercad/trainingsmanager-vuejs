const dayLength = 86400000;
export const latestBlockDate = '2100-01-01';

export function localTrainingDate(value) {
  const date = new Date(value);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-');
}

function dateNumber(value) {
  return Date.parse(value + 'T00:00:00Z');
}

export function validBlockStart(value) {
  const time = dateNumber(value);
  return Number.isFinite(time) && value >= '2000-01-01' && value <= '2099-12-19'
    && new Date(time).toISOString().slice(0, 10) === value;
}

export function blockWeekDate(start, week, day = 0) {
  return new Date(dateNumber(start) + (week * 7 + day) * dayLength).toISOString().slice(0, 10);
}

export function blockWeekIndex(block, date) {
  return Math.floor((dateNumber(date) - dateNumber(block.start)) / (7 * dayLength));
}

export function scheduledUnits(program, value) {
  if (!program) return [];
  const date = new Date(value);
  const units = program.block
    ? program.block.weeks[blockWeekIndex(program.block, localTrainingDate(date))]?.units ?? []
    : program.units;
  return units.filter(unit => unit.days.includes(date.getDay()));
}

export function blockUnitTarget(programId, weekIndex, unitId) {
  return [programId, 'woche', weekIndex, unitId].join(':');
}

export function copiedBlockWeek(units) {
  return {
    units: units.map(unit => ({
      id: unit.id, name: unit.name, days: [...unit.days],
      ...(unit.trainingArea ? { trainingArea: unit.trainingArea } : {}),
      items: unit.items.map(item => ({ ...item }))
    }))
  };
}

export function blockEntries(program, history) {
  return history.filter(entry => entry.programId === program.id && entry.scheduledFor
    && entry.blockStart === program.block?.start);
}

function totals(items, planned) {
  return items.reduce((sum, item) => {
    const count = planned ? item.sets : 1;
    sum.sets += count;
    sum.reps += (item.reps ?? 0) * count;
    sum.load += (item.reps ?? 0) * (item.weight ?? 0) * count;
    sum.duration += (item.duration ?? 0) * count * (planned && item.targetPerSide ? 2 : 1);
    sum.distance += (item.distance ?? 0) * count;
    return sum;
  }, { sets: 0, reps: 0, load: 0, duration: 0, distance: 0 });
}

export function plannedBlockItems(items) {
  return items.map(({ id, name, sets, reps, duration, distance, weight, rest, lift, hold, lower, targetPerSide, trainingPurpose, deviceTargets }) => ({
    id, name, sets, reps, duration, distance, weight, rest, lift, hold, lower, targetPerSide, trainingPurpose, deviceTargets
  }));
}

function preferredAttempt(entries) {
  return entries.slice().sort((left, right) =>
    Number(Boolean(left.incomplete)) - Number(Boolean(right.incomplete)) || right.finishedAt - left.finishedAt)[0];
}

export function occurrenceStatus(occurrence, today) {
  const result = occurrence.result;
  if (!result) return occurrence.date < today ? 'missed' : 'open';
  if (result.incomplete) return 'partial';
  const substituted = result.plannedItems?.length && result.logs.some(log => {
    const index = Number(log.slot?.split(':')[0]);
    const planned = result.plannedItems[index];
    const actual = result.items?.[index];
    return planned && actual && planned.id !== actual.id;
  });
  return substituted ? 'replaced' : 'completed';
}

export const occurrenceStatusLabels = {
  completed: 'Abgeschlossen',
  replaced: 'Mit Ersatzübung abgeschlossen',
  partial: 'Teilweise absolviert',
  missed: 'Ausgelassen im Tagebuch',
  open: 'Noch nicht absolviert · offen'
};

export function recordRecurringCalendar(versions, activeProgram, today) {
  const relevant = activeProgram && !activeProgram.block ? activeProgram : null;
  const snapshot = relevant ? {
    from: today,
    programId: relevant.id,
    programName: relevant.name,
    units: relevant.units.map(unit => ({
      id: unit.id, name: unit.name, days: [...unit.days].sort(), items: plannedBlockItems(unit.items)
    }))
  } : { from: today, programId: null, units: [] };
  const existing = versions.findLast(version => version.from <= today);
  const content = ({ programId, programName, units }) => JSON.stringify([
    programId, programName ?? '',
    units.map(unit => [unit.id, unit.name, [...unit.days].sort(), plannedBlockItems(unit.items)])
  ]);
  if (existing ? content(existing) === content(snapshot) : !relevant) return versions;
  return [...versions.filter(version => version.from !== today), snapshot].sort((a, b) => a.from.localeCompare(b.from));
}

export function calendarOccurrences(program, history, start, end, today, versions = []) {
  if (!program) return [];
  const dated = program.block ? blockReport(program, history).flatMap(week => week.sessions) : [];
  const occurrences = dated.filter(occurrence => occurrence.date >= start && occurrence.date < end);
  for (let date = start; date < end; date = blockWeekDate(date, 0, 1)) {
    const version = versions.findLast(entry => entry.from <= date);
    if (version && version.programId !== program.id) continue;
    if (!version && program.block) continue;
    const source = version ?? program;
    const units = scheduledUnits(source, new Date(date + 'T12:00:00'));
    for (const unit of units) {
      if (occurrences.some(occurrence => occurrence.date === date && occurrence.unit.id === unit.id)) continue;
      const attempts = history.filter(entry => !entry.scheduledFor && entry.unitId === unit.id
        && (!entry.programId || entry.programId === program.id) && localTrainingDate(entry.finishedAt) === date);
      const result = preferredAttempt(attempts);
      // The unversioned part of a recurring plan cannot establish what was scheduled.
      if (result || version || date >= today) {
        const planned = result?.plannedItems ? { ...unit, name: result.name, items: result.plannedItems } : unit;
        occurrences.push({ date, unit: planned, attempts: attempts.length, result });
      }
    }
  }
  return occurrences.sort((a, b) => a.date.localeCompare(b.date));
}

export function blockProgramsWithArchive(programs, history) {
  const available = new Map(programs.filter(program => program.block).map(program => [program.id, program]));
  for (const entry of history) {
    if (!entry.programId || !entry.scheduledFor || !entry.plannedItems || available.has(entry.programId)) continue;
    const program = programs.find(candidate => candidate.id === entry.programId);
    available.set(entry.programId, {
      id: entry.programId,
      name: program?.name ?? entry.blockName ?? entry.name,
      archived: true,
      block: { start: null, weeks: [] }
    });
  }
  return [...available.values()];
}

export function formerBlockOccurrences(program, history, weeks) {
  const logged = new Map();
  for (const entry of history) {
    if (entry.programId !== program.id || !entry.scheduledFor) continue;
    const week = entry.blockStart === program.block.start
      ? weeks[blockWeekIndex(program.block, entry.scheduledFor)] : null;
    if (week?.sessions.some(session => session.date === entry.scheduledFor && session.unit.id === entry.unitId)) continue;
    const key = [entry.blockStart, entry.scheduledFor, entry.unitId].join(':');
    if (!logged.has(key)) logged.set(key, []);
    logged.get(key).push(entry);
  }
  return [...logged.values()].map(entries => {
    const result = preferredAttempt(entries);
    return {
      date: result.scheduledFor, unit: { id: result.unitId, name: result.name, items: result.plannedItems },
      attempts: entries.length, result
    };
  }).sort((left, right) => left.date.localeCompare(right.date));
}

export function blockReport(program, history) {
  const { start, weeks } = program.block;
  const entries = blockEntries(program, history);
  return weeks.map((week, index) => {
    const sessions = Array.from({ length: 7 }, (_, offset) => {
      const date = blockWeekDate(start, index, offset);
      return week.units.filter(unit => unit.days.includes(new Date(dateNumber(date)).getUTCDay())).map(unit => {
        const attempts = entries.filter(entry => entry.unitId === unit.id && entry.scheduledFor === date);
        const result = preferredAttempt(attempts);
        const planned = result?.plannedItems ? { ...unit, name: result.name, items: result.plannedItems } : unit;
        return { date, unit: planned, attempts: attempts.length, result };
      });
    }).flat();
    return {
      start: blockWeekDate(start, index),
      end: blockWeekDate(start, index, 6),
      sessions,
      scheduled: totals(sessions.flatMap(session => session.unit.items), true),
      performed: totals(sessions.flatMap(session => session.result?.logs ?? []), false),
      recorded: sessions.filter(session => session.result).length,
      completed: sessions.filter(session => session.result && !session.result.incomplete).length
    };
  });
}
