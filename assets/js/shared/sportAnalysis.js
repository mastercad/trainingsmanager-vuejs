import { goalAnalysis, goalMetric, sameReference } from './performanceAnalysis';
import { recordedComparisonGroup } from './trainingComparison';
import { trainingWeeks } from './trainingProgress';

export const cardioMetrics = {
  run: { heartRate: 'Herzfrequenz (bpm)', speed: 'Tempo (km/h)' },
  cycle: { heartRate: 'Herzfrequenz (bpm)', power: 'Leistung (W)' },
  endurance: { heartRate: 'Herzfrequenz (bpm)', speed: 'Tempo (km/h)', power: 'Leistung (W)' }
};

export const testDetails = {
  run: { route: 'Strecke / Kurs', surface: 'Untergrund', profile: 'Streckenprofil', weather: 'Wetter / Bedingungen' },
  cycle: { route: 'Strecke / Gerät / Leistungsmesser', profile: 'Profil / Widerstand', weather: 'Wetter / Bedingungen' },
  endurance: { route: 'Strecke / Gerät / Messquelle', surface: 'Untergrund / Umgebung', profile: 'Profil / Widerstand', weather: 'Bedingungen' },
  strength: { standard: 'Technikstandard', motion: 'Bewegungsumfang', device: 'Gerät oder Aufbau (auch ohne Gerät angeben)' },
  muscle: { standard: 'Messmethode', region: 'Messstelle und Körperseite' },
  skill: { standard: 'Gültigkeitsstandard', motion: 'Bewegungsumfang', device: 'Gerät oder Aufbau', lever: 'Hebel', support: 'Unterstützung', phase: 'Beobachtete Phase bei Fehlversuchen' },
  street: { standard: 'Regelwerk und Gültigkeitsstandard', motion: 'Bewegungsumfang', device: 'Stange, Barren oder Aufbau' }
};

export const optionalSportNumbers = {
  run: { ascent: ['Höhenmeter', 20000, 1] },
  cycle: { ascent: ['Höhenmeter', 20000, 1], bodyWeight: ['Körpergewicht (kg)', 500, .01] },
  endurance: { ascent: ['Höhenmeter', 20000, 1], bodyWeight: ['Körpergewicht (kg)', 500, .01] },
  skill: { assistance: ['Gemessene Unterstützung (kg)', 500, .01], bodyWeight: ['Körpergewicht (kg)', 500, .01], attempts: ['Versuche insgesamt', 1000, 1], valid: ['Gültige Versuche', 1000, 1], stage: ['Stufe deiner festgelegten Progression', 1000, 1] },
  street: { reserve: ['Wiederholungen in Reserve', 30, 1], load: ['Zusatzlast (kg)', 9999, .01], bodyWeight: ['Körpergewicht (kg)', 500, .01], reps: ['Gültige Wiederholungen', 1000, 1], attempts: ['Versuche insgesamt', 1000, 1], valid: ['Gültige Versuche', 1000, 1] },
  strength: { load: ['Zusatzlast (kg)', 9999, .01], reserve: ['Wiederholungen in Reserve', 30, 1], reps: ['Gültige Wiederholungen', 1000, 1], bodyWeight: ['Körpergewicht (kg)', 500, .01] },
  muscle: { bodyWeight: ['Körpergewicht (kg)', 500, .01] }
};

export function cardioDiscipline(log, profile) {
  if (log.analysis?.discipline) return log.analysis.discipline;
  const equipment = profile?.requiredEquipment ?? [];
  if (equipment.includes('Laufband')) return 'run';
  if (equipment.some(device => ['Fahrradergometer', 'Air Bike'].includes(device))) return 'cycle';
  return null;
}

export function usesDistance(goal) {
  return goal.discipline === 'run' || (goal.discipline === 'endurance' && goal.enduranceMeasure !== 'power');
}

function matchesEndurance(log, profile, discipline, exerciseId, exerciseIds) {
  if (exerciseIds?.length) return exerciseIds.includes(exerciseId);
  return cardioDiscipline(log, profile) === discipline;
}

function zoneIndex(value, limits) {
  const index = limits.findIndex(limit => value < limit);
  return index < 0 ? limits.length : index;
}

function measuredCardio(log, metric) {
  if (metric === 'speed') return log.distance > 0 && log.duration > 0 ? log.distance * 3.6 / log.duration : null;
  return log.analysis?.[metric] ?? null;
}

export function intensityWeeks(history, catalog, now, discipline, metric, limits, exerciseIds) {
  const starts = trainingWeeks([], now, 8).map(week => week.start);
  const profiles = new Map(catalog.map(profile => [profile.id, profile]));
  return starts.map((start, index) => {
    const bins = [0, 0, 0, 0, 0];
    let unknown = 0;
    for (const entry of history) {
      if (entry.finishedAt < start || entry.finishedAt >= (starts[index + 1] ?? now + 1)) continue;
      for (const log of entry.logs) {
        const exerciseId = entry.items?.[Number(log.slot?.split(':')[0])]?.id;
        const profile = profiles.get(exerciseId);
        if (!log.duration || !matchesEndurance(log, profile, discipline, exerciseId, exerciseIds)) continue;
        const value = measuredCardio(log, metric);
        if (!Number.isFinite(value) || !limits) unknown += log.duration;
        else {
          bins[zoneIndex(value, limits)] += log.duration;
        }
      }
    }
    return { start, bins, unknown };
  });
}

export function enduranceSections(discipline, sections, distanceBased = discipline === 'run') {
  const measured = sections.flatMap(section => {
    const raw = distanceBased ? section.distance : section.power;
    const value = distanceBased ? 3.6 * raw / section.seconds : raw;
    if (!(section.seconds > 0) || !Number.isFinite(raw) || !Number.isFinite(value) || value < 0) return [];
    const lower = Number.isFinite(section.targetMin) ? section.targetMin : null;
    const upper = Number.isFinite(section.targetMax) ? section.targetMax : null;
    const targetResult = lower == null && upper == null ? null
      : (lower == null || value >= lower) && (upper == null || value <= upper) ? 'met' : 'outside';
    return [{
      ...section, kind: section.kind ?? 'unspecified', value, targetResult,
      timingDifference: Number.isFinite(section.targetSeconds) ? section.seconds - section.targetSeconds : null
    }];
  });
  const work = measured.filter(section => section.kind === 'work');
  const initial = work[0];
  const comparable = work.length > 1 && work.length === sections.filter(section => section.kind === 'work').length
    && initial.value > 0 && work.every(section => section.seconds === initial.seconds
      && (section.targetSeconds ?? null) === (initial.targetSeconds ?? null)
      && (section.targetMin ?? null) === (initial.targetMin ?? null) && (section.targetMax ?? null) === (initial.targetMax ?? null));
  const first = initial?.value;
  const last = work.at(-1)?.value;
  return {
    measured, first, last,
    fade: comparable ? 100 * (first - last) / first : null,
    min: comparable ? Math.min(...work.map(section => section.value)) : null,
    max: comparable ? Math.max(...work.map(section => section.value)) : null
  };
}

export function enduranceProfile(goals, discipline, exerciseIds = [], distanceBased = discipline === 'run') {
  const points = new Map();
  for (const goal of goals.filter(goal => goal.discipline === discipline
    && [...(goal.exerciseIds ?? [])].sort().join(',') === [...exerciseIds].sort().join(',')
    && usesDistance(goal) === distanceBased)) {
    for (const point of goalAnalysis(goal).points) {
      const seconds = point.values.seconds;
      const value = distanceBased ? point.values.distance * 3.6 / seconds : point.values.power;
      if (!(seconds > 0 && value > 0)) continue;
      const route = [point.conditions, point.details?.route, point.details?.profile, point.details?.surface, point.details?.weather].filter(Boolean).join(' · ');
      const group = [route, point.variant].filter(Boolean).join(' · ') || 'Bedingungen ohne Angabe';
      const key = JSON.stringify([group, seconds]);
      if (!points.has(key) || points.get(key).value < value) points.set(key, { key, group, seconds, value, date: point.date });
    }
  }
  return [...points.values()].sort((a, b) => a.group.localeCompare(b.group) || a.seconds - b.seconds);
}

function blockStimulus(history, profiles, review, from, to) {
  let sessions = 0;
  let amount = 0;
  let missing = 0;
  const efforts = [];
  for (const entry of history) {
    if (entry.finishedAt < from || entry.finishedAt >= to) continue;
    const relevant = [];
    for (const log of entry.logs) {
      const item = entry.items?.[Number(log.slot?.split(':')[0])];
      const profile = profiles.get(item?.id);
      const group = recordedComparisonGroup(profile, item, log);
      if (['run', 'cycle', 'endurance'].includes(review.focus)) {
        if (!matchesEndurance(log, profile, review.focus, item?.id, review.exerciseIds) || !log.duration) continue;
        if (review.zone != null && review.zoneSettings) {
          const value = measuredCardio(log, review.zoneSettings.metric);
          if (!Number.isFinite(value)) missing += log.duration / 60;
          if (!Number.isFinite(value) || zoneIndex(value, review.zoneSettings.limits) + 1 !== review.zone) continue;
        }
        amount += log.duration / 60;
      } else {
        const muscle = review.focus.startsWith('muscle:') && profile?.muscles?.some(m =>
          'muscle:' + m.id === review.focus && m.level === 'primary');
        if (review.focus !== group && !muscle && review.focus !== 'exercise:' + item?.id) continue;
        if (review.maxReserve != null) {
          const reserve = log.analysis?.reserve;
          if (!Number.isFinite(reserve)) missing++;
          if (!Number.isFinite(reserve) || reserve > review.maxReserve) continue;
        }
        amount++;
      }
      relevant.push(log);
    }
    if (relevant.length) sessions++;
    for (const log of relevant) if (Number.isFinite(log.effort)) efforts.push(log.effort);
  }
  return { sessions, amount, missing, efforts: efforts.length, effort: efforts.length ? efforts.reduce((a, b) => a + b, 0) / efforts.length : null };
}

export function blockReview(goal, history, catalog, now = Date.now()) {
  const review = goal.review;
  if (!review) return null;
  const from = new Date(review.from + 'T00:00:00').getTime();
  const to = new Date(review.to + 'T00:00:00').getTime();
  const profiles = new Map(catalog.map(profile => [profile.id, profile]));
  const points = goalAnalysis(goal).points;
  const baseline = points.findLast(point => point.id === review.baselineId && point.date < from);
  const followUps = baseline ? points.filter(point => point.date >= to && sameReference(goal, point, baseline)) : [];
  const after = review.followUpId ? followUps.find(point => point.id === review.followUpId) : followUps[0];
  const change = after ? after.value - baseline.value : null;
  const direction = goalMetric(goal).direction;
  const outcome = change === null || direction === 0 || !Number.isFinite(goal.tolerance)
    ? null
    : Math.abs(change) <= goal.tolerance ? 'within' : change * direction > 0 ? 'improved' : 'declined';
  const before = blockStimulus(history, profiles, review, from - (to - from), from);
  const current = blockStimulus(history, profiles, review, from, to);
  return { before, current, baseline, after, followUps, change, complete: now >= to,
    targetMet: current.amount >= review.target,
    result: outcome };
}

export function relatedReference(goal, other, reviewResult) {
  if (!other || !reviewResult?.baseline || !reviewResult?.after) return null;
  const from = reviewResult.baseline.date;
  const to = reviewResult.after.date;
  const eligible = goalAnalysis(other).points.filter(point => point.date >= from && point.date <= to);
  const first = eligible[0];
  const last = first && eligible.findLast(point => sameReference(other, point, first));
  if (!last || first.date === last.date) return null;
  const direction = goalMetric(other).direction;
  const change = last.value - first.value;
  return { first, last, improved: change * direction > other.tolerance, mainStable: reviewResult.result === 'within' };
}

export function skillProgress(points) {
  const validStages = points.filter(point => Number.isInteger(point.extras?.stage)
    && Boolean(point.details?.standard)
    && (point.attemptLog?.some(attempt => attempt.valid) || point.extras.valid > 0 || point.values.valid > 0));
  const milestones = [];
  for (const point of validStages) {
    if (!milestones.length || point.extras.stage > milestones.at(-1).extras.stage) milestones.push(point);
  }
  const failures = new Map();
  let withoutPhase = 0;
  for (const point of points.slice(-5)) {
    for (const attempt of point.attemptLog ?? []) {
      if (attempt.valid) continue;
      if (attempt.phase) failures.set(attempt.phase, (failures.get(attempt.phase) ?? 0) + 1);
      else withoutPhase++;
    }
  }
  return { milestones, failures: [...failures].sort((a, b) => b[1] - a[1]), withoutPhase };
}

export function recordedEnduranceSessions(history, catalog, discipline, exerciseIds, distanceBased = discipline === 'run') {
  const profiles = new Map(catalog.map(profile => [profile.id, profile]));
  return history.flatMap(entry => {
    const sections = [];
    let missing = 0;
    for (const log of entry.logs) {
      const index = Number(log.slot?.split(':')[0]);
      const profile = profiles.get(entry.items?.[index]?.id);
      if (!matchesEndurance(log, profile, discipline, entry.items?.[index]?.id, exerciseIds)) continue;
      const field = distanceBased ? 'distance' : 'power';
      const value = distanceBased ? log.distance : log.analysis?.power;
      if (log.duration > 0 && value > 0) sections.push({ seconds: log.duration, [field]: value });
      else missing++;
    }
    return sections.length ? [{
      id: String(entry.startedAt), date: entry.finishedAt, name: entry.name, sections, missing,
      analysis: enduranceSections(discipline, sections, distanceBased)
    }] : [];
  });
}
