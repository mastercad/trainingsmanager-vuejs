import { matchesGuideResult } from './beginnerGuidance';
import { matchesSearch } from './exerciseSearch';

export function metricValue(set, metric) {
  const value = set[metric];
  return Number.isFinite(value) && (metric === 'weight' ? value > 0 : value >= 0) ? value : null;
}

export function exerciseProgress(history, name, metric, limit = Infinity, includeIncomplete = false) {
  return history
    .filter(entry => !entry.incomplete || includeIncomplete)
    .map(entry => ({
      id: entry.startedAt,
      date: entry.finishedAt,
      incomplete: entry.incomplete,
      sets: entry.logs.filter(set => set.name === name && metricValue(set, metric) !== null)
    }))
    .filter(entry => entry.sets.length)
    .sort((left, right) => left.date - right.date)
    .slice(-limit)
    .map(entry => ({ ...entry, value: Math.max(...entry.sets.map(set => metricValue(set, metric))) }));
}

function monday(now) {
  const beginning = new Date(now);
  beginning.setHours(0, 0, 0, 0);
  beginning.setDate(beginning.getDate() - (beginning.getDay() + 6) % 7);
  return beginning;
}

export function trainingWeek(history, now) {
  const beginning = monday(now).getTime();
  return history.filter(entry => !entry.incomplete && entry.finishedAt >= beginning && entry.finishedAt <= now).length;
}

export function trainingWeeks(history, now, count = 4) {
  const current = monday(now);
  return Array.from({ length: count }, (_, index) => {
    const start = new Date(current);
    start.setDate(current.getDate() - (count - index - 1) * 7);
    const end = new Date(start);
    end.setDate(start.getDate() + 7);
    return {
      start: start.getTime(),
      count: history.filter(entry => !entry.incomplete && entry.finishedAt >= start.getTime()
        && entry.finishedAt < end.getTime() && entry.finishedAt <= now).length
    };
  });
}

export function filterTrainingHistory(history, { query, days }, now) {
  const start = new Date(now);
  start.setDate(start.getDate() - days);
  return history.filter(entry => (!days || entry.finishedAt >= start.getTime())
    && matchesSearch([entry.name, ...entry.logs.map(set => set.name)].filter(Boolean).join(' '), query));
}

export function repetitions(logs) {
  return logs.reduce((sum, set) => sum + (set.reps ?? 0), 0);
}

export function goalProgress(history, settings, catalog = []) {
  if (!settings?.goal) return null;
  const { goal } = settings;
  const recent = history.filter(entry => matchesGuideResult(entry, settings) && !entry.incomplete && entry.logs.length);
  if (['activity', 'weight', 'stretch', 'mobility', 'custom'].includes(goal)) {
    return { kind: 'practice', sessions: recent.length };
  }
  const [latest, previous] = recent;
  if (!previous) return { kind: 'waiting' };
  const metric = goal === 'endurance' ? 'duration' : goal === 'strength' ? 'reps' : null;
  if (!metric) return { kind: 'practice' };
  const latestSet = latest.logs.find(set => metricValue(set, metric) !== null);
  const previousSet = previous.logs.find(set => set.name === latestSet?.name && metricValue(set, metric) !== null);
  if (!latestSet || !previousSet) return { kind: 'different' };

  const exercise = latest.items?.[Number(latestSet.slot?.split(':')[0])];
  const profile = catalog.find(entry => entry.id === exercise?.id);
  const fields = new Map([...profile?.deviceSettings ?? [], ...exercise?.deviceSettings?.filter(field => field.measurement?.role) ?? []]
    .map(field => [field.id, field.measurement?.role]));
  const comparableDeviceSettings = set => Object.entries(set.deviceMeasurements ?? {})
    .filter(([id]) => fields.get(id) !== 'outcome').sort();
  const treadmillSettings = set => set.treadmillPhases?.map(phase => [phase.at, phase.speed, phase.incline ?? null]);
  if (latestSet.weight !== previousSet.weight
      || JSON.stringify(comparableDeviceSettings(latestSet)) !== JSON.stringify(comparableDeviceSettings(previousSet))
      || JSON.stringify(treadmillSettings(latestSet)) !== JSON.stringify(treadmillSettings(previousSet))) {
    return { kind: 'different' };
  }

  const difference = latestSet[metric] - previousSet[metric];
  if (difference < 0 && previous.feedback === 'hard') return { kind: 'adjusted', name: latestSet.name };
  return { kind: 'change', name: latestSet.name, metric, difference };
}


export function treadmillComparison(history, exerciseName, includeIncomplete) {
  const relevant = history.filter(entry => includeIncomplete || !entry.incomplete)
    .map(entry => ({
      ...entry,
      rounds: entry.logs.filter(set => set.name === exerciseName && metricValue(set, 'duration') !== null)
    }))
    .filter(entry => entry.rounds.length)
    .sort((a, b) => b.finishedAt - a.finishedAt);
  if (!relevant.some(entry => entry.rounds.some(set => set.treadmillPhases?.length))) return [];
  return relevant.slice(0, 2);
}

export function strengthSessions(history, exerciseName, includeIncomplete) {
  return history.filter(entry => includeIncomplete || !entry.incomplete)
    .map(entry => ({
      ...entry,
      sets: entry.logs.filter(set => set.name === exerciseName && metricValue(set, 'reps') !== null)
    }))
    .filter(entry => entry.sets.length)
    .sort((left, right) => right.finishedAt - left.finishedAt);
}
