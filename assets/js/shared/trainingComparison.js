import { catalogueMovementOptions } from './muscleLoad';
import { trainingWeeks } from './trainingProgress';
import { blockWeekDate, calendarOccurrences, localTrainingDate, occurrenceStatus } from './trainingBlocks';

const domains = new Map([
  ['cardio', 'Ausdauer'], ['conditioning', 'Kraftausdauer'], ['mobility', 'Mobilität'], ['breathing', 'Atemübungen'], ['hold', 'Halteübungen ohne Bewegungszuordnung'], ['strength', 'Kraft ohne Bewegungszuordnung']
]);

export function comparisonGroup(profile, item) {
  if ((item?.measurement ?? profile?.measurement) === 'cardio') return 'cardio';
  if (profile?.movement === 'mobility') return 'mobility';
  const styles = profile?.style?.split(', ') ?? [];
  if (styles.includes('Atmung')) return 'breathing';
  if (styles.includes('Dehnung') || styles.includes('Dehnen')) return 'mobility';
  if (styles.includes('Gleichgewicht')) return 'balance';
  if (profile?.movement) return profile.movement;
  if (styles.includes('Kraftausdauer')) return 'conditioning';
  if (item?.duration != null) return styles.includes('Isometrie') ? 'hold' : null;
  return item?.reps > 0 ? 'strength' : null;
}

export function recordedComparisonGroup(profile, item, log) {
  const stored = log?.analysis?.group;
  if (stored && stored !== 'strength' && stored !== 'hold') return stored;
  return comparisonGroup(profile, item) ?? stored;
}

function aggregate(entries, profiles, labels, start, end) {
  const groups = new Map();
  const muscles = new Map();
  let unclassified = 0;
  let movementCoverage = 0;
  let muscleCoverage = 0;
  let strengthRecorded = 0;
  let recorded = 0;
  let observed = false;
  for (const entry of entries) {
    if (entry.finishedAt < start || entry.finishedAt >= end) continue;
    observed = true;
    recorded += entry.logs.length;
    const logs = new Map(entry.logs.map(log => [log.slot, log]));
    const recordedSlots = new Set();
    for (const [index, item] of (entry.items ?? []).entries()) {
      const profile = profiles.get(item.id);
      for (let position = 1; position <= item.sets; position++) {
        const slot = index + ':' + position;
        recordedSlots.add(slot);
        const log = logs.get(slot);
        const key = recordedComparisonGroup(profile, item, log);
        const strength = log && key !== 'cardio' && key !== 'mobility' && item.reps > 0;
        if (strength) strengthRecorded++;
        if (!key) {
          unclassified += Number(Boolean(log));
          continue;
        }
        const value = groups.get(key) ?? {
          planned: 0, performed: 0, timed: 0, seconds: 0, targetMet: 0, exercises: new Set(), effort: new Map()
        };
        groups.set(key, value);
        value.planned++;
        if (!log) continue;
        value.performed++;
        if (labels.has(key)) movementCoverage++;
        if (Number.isInteger(log.effort) && log.effort >= 1 && log.effort <= 10) {
          const bucket = value.effort.get(log.effort) ?? { count: 0, seconds: 0 };
          bucket.count++;
          bucket.seconds += log.duration ?? 0;
          value.effort.set(log.effort, bucket);
        }
        if (strength) {
          const primary = profile?.muscles?.filter(muscle => muscle.level === 'primary') ?? [];
          if (primary.length) muscleCoverage++;
          for (const muscle of primary) {
            const exposure = muscles.get(muscle.id) ?? { name: muscle.name, sets: 0, reserve: new Map() };
            exposure.sets++;
            const reserve = log.analysis?.reserve;
            if (Number.isInteger(reserve)) exposure.reserve.set(reserve, (exposure.reserve.get(reserve) ?? 0) + 1);
            muscles.set(muscle.id, exposure);
          }
        }
        value.exercises.add(item.name);
        if (Number.isFinite(log.duration)) {
          value.seconds += log.duration;
          value.timed++;
        }
        const metTarget = item.duration != null
          ? Number.isFinite(log.duration) && log.duration >= item.duration
            && (item.distance == null || (Number.isFinite(log.distance) && log.distance >= item.distance))
          : Number.isFinite(log.reps) && log.reps >= item.reps && Number.isFinite(log.weight) && log.weight >= item.weight;
        if (metTarget) value.targetMet++;
      }
    }
    const unmatched = entry.logs.filter(log => !recordedSlots.has(log.slot));
    unclassified += unmatched.length;
    strengthRecorded += unmatched.filter(log => log.reps > 0).length;
  }
  return { groups, unclassified, observed, muscles, movementCoverage, muscleCoverage, strengthRecorded, recorded };
}

export function combinedComparison(groups) {
  if (!groups.size) return undefined;
  const total = { planned: 0, performed: 0, timed: 0, seconds: 0, targetMet: 0, exercises: new Set(), effort: new Map() };
  for (const value of groups.values()) {
    for (const key of ['planned', 'performed', 'timed', 'seconds', 'targetMet']) total[key] += value[key];
    for (const name of value.exercises) total.exercises.add(name);
    for (const [rating, bucket] of value.effort) {
      const current = total.effort.get(rating) ?? { count: 0, seconds: 0 };
      total.effort.set(rating, { count: current.count + bucket.count, seconds: current.seconds + bucket.seconds });
    }
  }
  return total;
}

export function comparisonWeeks(history, catalog, now, program = null, versions = []) {
  const labels = new Map(catalogueMovementOptions(catalog).map(({ value, label }) => [value, label]));
  const profiles = new Map(catalog.map(profile => [profile.id, profile]));
  const entries = history.filter(entry => entry.finishedAt <= now);
  const starts = trainingWeeks([], now, 8).map(week => week.start);
  const today = localTrainingDate(now);
  const calendar = calendarOccurrences(program, entries, localTrainingDate(starts[0]), blockWeekDate(localTrainingDate(starts.at(-1)), 1), today, versions);
  const weeks = starts.map((start, index) => {
    const end = starts[index + 1] ?? now + 1;
    const date = localTrainingDate(start);
    const last = blockWeekDate(date, 1);
    const occurrences = calendar.filter(occurrence => occurrence.date >= date && occurrence.date < last)
      .map(occurrence => ({ ...occurrence, status: occurrenceStatus(occurrence, today) }));
    const scheduled = new Map();
    for (const occurrence of occurrences) {
      for (const item of occurrence.unit.items) {
        const key = comparisonGroup(profiles.get(item.id), item);
        if (key) scheduled.set(key, (scheduled.get(key) ?? 0) + item.sets);
      }
    }
    const result = aggregate(entries, profiles, labels, start, end);
    return { start, occurrences, scheduled, ...result };
  });
  const first = weeks.findIndex(week => week.observed || week.occurrences.length);
  const visible = weeks.slice(first < 0 ? -1 : first);
  const keys = [...new Set(visible.flatMap(week => [...week.groups.keys(), ...week.scheduled.keys()]))];
  const distribution = keys.filter(key => labels.has(key) && key !== 'mobility').map(key => {
    const totals = visible.slice(-4).reduce((sum, week) => {
      sum.performed += week.groups.get(key)?.performed ?? 0;
      const planned = program ? week.scheduled.get(key) ?? 0 : week.groups.get(key)?.planned ?? 0;
      sum.planned += planned;
      if (planned > 0) sum.plannedWeeks++;
      return sum;
    }, { performed: 0, planned: 0, plannedWeeks: 0 });
    return { key, label: labels.get(key), ...totals };
  }).filter(({ planned, performed }) => planned > 0 || performed > 0).sort((a, b) => b.performed - a.performed);
  const coverage = visible.reduce((totals, week) => ({
    recorded: totals.recorded + week.recorded,
    movement: totals.movement + week.movementCoverage,
    muscles: totals.muscles + week.muscleCoverage,
    strength: totals.strength + week.strengthRecorded
  }), { recorded: 0, movement: 0, muscles: 0, strength: 0 });
  const option = key => ({ key, label: labels.get(key) ?? domains.get(key) ?? 'Früheres Bewegungsmuster' });
  const sortGroups = groups => groups.map(option).sort((a, b) => a.label.localeCompare(b.label, 'de'));
  const catalogKeys = new Set(catalog.filter(exercise => exercise.selectable !== false)
    .map(exercise => comparisonGroup(exercise, exercise.measurement === 'time' ? { duration: 1 } : {}))
    .filter(key => key && !keys.includes(key)));
  return { weeks: visible, distribution, coverage, groups: sortGroups(keys), otherGroups: sortGroups([...catalogKeys]) };
}
