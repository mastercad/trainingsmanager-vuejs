import { entriesForProgram } from './planProgress';
import { forecastBacktest, forecastRate, applyForecastMethod } from './forecastBacktest';

export const disciplines = {
  run: { label: 'Laufen', metrics: ['time', 'speed', 'speedAtPulse', 'speedAtEffort', 'heartRate', 'fade'] },
  cycle: { label: 'Rad / Ergometer', metrics: ['power', 'relativePower', 'fade', 'heartRate'] },
  endurance: { label: 'Weitere Ausdauersportart', metrics: ['time', 'speed', 'speedAtPulse', 'speedAtEffort', 'power', 'relativePower', 'fade', 'heartRate'] },
  strength: { label: 'Maximalkraft', metrics: ['load', 'estimatedMax', 'reps', 'relativeLoad'] },
  wellbeing: { label: 'Bewegung, Beweglichkeit und Gewicht', metrics: ['bodyWeight', 'hold', 'reps'] },
  muscle: { label: 'Muskelaufbau', metrics: ['size', 'bodyWeight'] },
  skill: { label: 'Calisthenics · Skills', metrics: ['hold', 'reps', 'success', 'assistance'] },
  street: { label: 'Streetlifting', metrics: ['load', 'relativeLoad', 'reps'] }
};

export const performanceMetrics = {
  custom: { label: 'Eigene Messgröße', unit: '', direction: 0, fields: ['customValue'] },
  time: { label: 'Testzeit', unit: 's', direction: -1, fields: ['seconds', 'distance'] },
  speed: { label: 'Tempo', unit: 'km/h', direction: 1, fields: ['seconds', 'distance'] },
  speedAtPulse: { label: 'Tempo bei festgelegtem Pulsbereich', unit: 'km/h', direction: 1, fields: ['seconds', 'distance', 'heartRate', 'pulseLow', 'pulseHigh'] },
  speedAtEffort: { label: 'Tempo bei festgelegter Anstrengung', unit: 'km/h', direction: 1, fields: ['seconds', 'distance', 'steadyEffort'] },
  heartRate: { label: 'Herzfrequenz bei festgelegter Leistung', unit: 'bpm', direction: -1, fields: ['heartRate', 'workload', 'seconds'] },
  power: { label: 'Mittlere Leistung im Testintervall', unit: 'W', direction: 1, fields: ['power', 'seconds'] },
  relativePower: { label: 'Leistung relativ zum Körpergewicht', unit: 'W/kg', direction: 1, fields: ['power', 'bodyWeight', 'seconds'] },
  fade: { label: 'Tempo- oder Leistungsverlust zum Ende', unit: '%', direction: -1, fields: ['first', 'last'] },
  load: { label: 'Gültige Zusatzlast', unit: 'kg', direction: 1, fields: ['load'] },
  estimatedMax: { label: 'Geschätztes Einwiederholungsmaximum', unit: 'kg', direction: 1, fields: ['load', 'reps', 'reserve'] },
  relativeLoad: { label: 'Zusatzlast relativ zum Körpergewicht', unit: 'kg/kg', direction: 1, fields: ['load', 'bodyWeight'] },
  reps: { label: 'Gültige Wiederholungen', unit: 'Wdh.', direction: 1, fields: ['reps'] },
  size: { label: 'Umfang der Zielregion', unit: 'cm', direction: 1, fields: ['size'] },
  bodyWeight: { label: 'Körpergewicht', unit: 'kg', direction: 0, fields: ['bodyWeight'] },
  hold: { label: 'Gültige Haltezeit', unit: 's', direction: 1, fields: ['seconds'] },
  success: { label: 'Gültige Versuche', unit: '%', direction: 1, fields: ['valid', 'attempts'] },
  assistance: { label: 'Gemessene Unterstützung', unit: 'kg', direction: -1, fields: ['assistance'] }
};

export const measurementFields = {
  customValue: ['Messwert', 1000000, 0.0001],
  seconds: ['Zeit (s)', 86400, 0.01], distance: ['Strecke (m)', 1000000, 0.01],
  pulseLow: ['Untergrenze Testpuls (bpm)', 300, 1], pulseHigh: ['Obergrenze Testpuls (bpm)', 300, 1],
  steadyEffort: ['Anstrengung (1–10)', 10, 1],
  heartRate: ['Mittlere Herzfrequenz (bpm)', 300, 1], power: ['Mittlere Leistung (W)', 3000, 1], workload: ['Konstante Belastung', 3000, 0.01],
  bodyWeight: ['Körpergewicht (kg)', 500, 0.01], first: ['Tempo oder Leistung im ersten Abschnitt', 10000, 0.01],
  last: ['Tempo oder Leistung im letzten Abschnitt', 10000, 0.01], load: ['Zusatzlast (kg)', 9999, 0.01],
  reps: ['Gültige Wiederholungen', 1000, 1], reserve: ['Geschätzte Wiederholungen in Reserve', 30, 1],
  size: ['Umfang (cm)', 300, 0.01], valid: ['Gültige Versuche', 1000, 1], attempts: ['Versuche insgesamt', 1000, 1],
  assistance: ['Gemessene Unterstützung (kg)', 500, 0.01]
};

export function goalMetric(goal) {
  if (goal.metric === 'bodyWeight') return { ...performanceMetrics.bodyWeight, direction: goal.weightDirection ?? 0 };
  const definition = performanceMetrics[goal.metric];
  if (goal.metric !== 'custom') return definition;
  return { ...definition, label: goal.customLabel, unit: goal.customUnit, direction: goal.customDirection };
}

function metricValue(metric, values) {
  const definition = performanceMetrics[metric];
  if (!definition || !definition.fields.every(field => Number.isFinite(values[field]) && (field === 'customValue' || values[field] >= 0))) return null;
  switch (metric) {
  case 'time': return values.distance > 0 && values.seconds > 0 ? values.seconds : null;
  case 'speed': return values.distance > 0 && values.seconds > 0 ? values.distance * 3.6 / values.seconds : null;
  case 'speedAtPulse':
    if (values.pulseLow <= 0 || values.heartRate < values.pulseLow || values.heartRate > values.pulseHigh) return null;
    return values.distance > 0 && values.seconds > 0 ? values.distance * 3.6 / values.seconds : null;
  case 'speedAtEffort':
    return values.steadyEffort >= 1 && values.distance > 0 && values.seconds > 0 ? values.distance * 3.6 / values.seconds : null;
  case 'heartRate': return values.seconds > 0 && values.workload > 0 && values.heartRate > 0 ? values.heartRate : null;
  case 'power': return values.seconds > 0 ? values.power : null;
  case 'relativePower': return values.bodyWeight > 0 && values.seconds > 0 ? values.power / values.bodyWeight : null;
  case 'relativeLoad': return values.bodyWeight > 0 ? values.load / values.bodyWeight : null;
  case 'fade': return values.first > 0 ? 100 * (values.first - values.last) / values.first : null;
  case 'estimatedMax':
    return values.load > 0 && values.reps >= 1 && values.reps <= 10 && values.reserve === 0
      ? values.reps === 1 ? values.load : values.load * (1 + values.reps / 30)
      : null;
  case 'success': return values.attempts > 0 && values.valid <= values.attempts ? values.valid / values.attempts * 100 : null;
  default: return values[definition.fields[0]];
  }
}

export function referenceValue(metric, values) {
  const value = metricValue(metric, values);
  return value == null ? null : Math.round(value * 10000) / 10000;
}

const day = 86400000;
function localDayBoundary(value, offset = 0) {
  const date = new Date(value);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset).getTime();
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.ceil((sorted.length - 1) / 2)]) / 2;
}

function recordedMedian(values) {
  const recorded = values.filter(Number.isFinite);
  return recorded.length ? median(recorded) : null;
}



const testTextFields = ['route', 'surface', 'profile', 'weather', 'standard', 'motion', 'device', 'lever', 'support', 'region'];
const referenceValueFields = {
  time: ['distance'], speed: ['distance'], speedAtPulse: ['distance', 'pulseLow', 'pulseHigh'],
  speedAtEffort: ['distance', 'steadyEffort'], power: ['seconds'], relativePower: ['seconds'],
  heartRate: ['workload', 'seconds']
};
const comparisonLabels = {
  standard: 'Ausführungsstandard', motion: 'Bewegungsumfang', device: 'Gerät oder Aufbau',
  lever: 'Hebel oder Halteposition', assistance: 'Unterstützung', reps: 'Gültige Wiederholungen',
  reserve: 'Wiederholungen in Reserve', load: 'Zusatzlast'
};

function isSkillTest(goal) {
  return ['hold', 'assistance'].includes(goal.metric)
    || (goal.discipline === 'skill' && ['reps', 'success'].includes(goal.metric));
}

function numericTestValue(record, key) {
  const value = record.values?.[key] ?? record.extras?.[key];
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function textTestValue(record, key) {
  return String(record.details?.[key] ?? '').trim();
}

function rawComparisonMissing(goal, record) {
  const skill = isSkillTest(goal);
  const loaded = ['load', 'relativeLoad', 'estimatedMax', 'reps'].includes(goal.metric);
  const missing = [];
  if (loaded || skill) {
    missing.push(...['standard', 'motion', 'device'].filter(key => !textTestValue(record, key)));
  }
  if (['load', 'relativeLoad'].includes(goal.metric)) {
    if (!(numericTestValue(record, 'reps') >= 1)) missing.push('reps');
    if (numericTestValue(record, 'reserve') == null) missing.push('reserve');
  }
  if (goal.metric === 'reps' && numericTestValue(record, 'load') == null) missing.push('load');
  if (goal.metric === 'hold' && !textTestValue(record, 'lever')) missing.push('lever');
  if (skill && goal.metric !== 'assistance'
    && numericTestValue(record, 'assistance') == null && !textTestValue(record, 'support')) missing.push('assistance');
  return missing;
}

export function referenceRequirements(goal, record) {
  return rawComparisonMissing(goal, record).map(key => comparisonLabels[key]);
}

const disruptedHealth = ['symptoms', 'illness', 'stopped', 'warning'];

function sameIntervalTask(first, second) {
  const givenTask = record => (record.sections ?? []).map(section => [
    section.kind ?? null,
    section.targetSeconds ?? (section.kind === 'recovery' ? section.seconds : null),
    section.targetMin ?? null,
    section.targetMax ?? null
  ]);
  return JSON.stringify(givenTask(first)) === JSON.stringify(givenTask(second));
}


export function sameReference(goal, first, second) {
  if (!first || !second || rawComparisonMissing(goal, first).length || rawComparisonMissing(goal, second).length
    || disruptedHealth.includes(first.healthStatus) || disruptedHealth.includes(second.healthStatus)) return false;

  const skill = isSkillTest(goal);
  const structured = [
    ...(['load', 'relativeLoad'].includes(goal.metric) ? ['reps', 'reserve'] : []),
    ...(goal.metric === 'reps' || skill ? ['load'] : []),
    ...(!skill && ['load', 'relativeLoad', 'estimatedMax', 'reps'].includes(goal.metric) ? ['assistance'] : []),
    ...(skill ? ['stage', ...(goal.metric !== 'assistance' ? ['assistance'] : [])] : [])
  ];
  return first.variant === second.variant && first.conditions === second.conditions
    && (first.protocolVersion ?? 1) === (second.protocolVersion ?? 1)
    && testTextFields.every(field => textTestValue(first, field) === textTestValue(second, field))
    && structured.every(field => numericTestValue(first, field) === numericTestValue(second, field))
    && sameIntervalTask(first, second)
    && (first.side ?? '') === (second.side ?? '')
    && (referenceValueFields[goal.metric] ?? []).every(field => first.values[field] === second.values[field]);
}

export const healthStatuses = [
  { value: 'clear', label: 'Keine aktuellen Beschwerden angegeben' },
  { value: 'symptoms', label: 'Neue oder zunehmende Beschwerden' },
  { value: 'illness', label: 'Aktuelle oder noch nicht überwundene Erkrankung' },
  { value: 'stopped', label: 'Belastungstest aus gesundheitlichen Gründen abgebrochen' },
  { value: 'warning', label: 'Warnzeichen wie Brustbeschwerden, ungewöhnliche Atemnot, Schwindel oder Ohnmacht' },
  { value: 'cleared', label: 'Wiedereinstieg ärztlich besprochen' }
];

export function guideSafety(goal, now = Date.now()) {
  const statusOptions = new Set(healthStatuses.map(option => option.value));
  const measurements = (goal.records ?? []).map(record => ({ date: record.date, status: record.healthStatus }));
  const checkIns = [...measurements, ...(goal.checkIns ?? []), goal.checkIn]
    .filter(entry => entry && Number.isFinite(entry.date) && entry.date <= now && statusOptions.has(entry.status))
    .sort((a, b) => a.date - b.date);
  const recent = checkIns.at(-1);
  const warning = checkIns.findLast(entry => entry.status === 'warning');
  const cleared = checkIns.findLast(entry => entry.status === 'cleared');
  if (warning && (!cleared || cleared.date <= warning.date)) {
    return { status: 'warning', repeatAllowed: false,
      message: 'Bei den eingetragenen Warnzeichen keinen weiteren Belastungstest durchführen. Lass die Beschwerden ärztlich abklären und besprich dabei auch den Wiedereinstieg.' };
  }
  if (recent?.status === 'cleared') {
    return { status: 'cleared', repeatAllowed: false,
      message: 'Halte dich beim Wiedereinstieg an die ärztlich besprochenen Schritte. Der Guide leitet daraus keinen Zeitpunkt für einen Belastungstest ab.' };
  }
  if (disruptedHealth.includes(recent?.status)) {
    return { status: recent.status, repeatAllowed: false,
      message: 'Für die eingetragenen Beschwerden, die Erkrankung oder den gesundheitlich bedingten Abbruch empfiehlt der Guide keinen Wiederholungstest. Lass anhaltende, zunehmende oder belastungsabhängige Beschwerden ärztlich abklären und besprich den Wiedereinstieg.' };
  }
  if (recent?.status !== 'clear' || localDayBoundary(recent.date) !== localDayBoundary(now)) {
    return { status: 'unknown', repeatAllowed: false,
      message: 'Für heute liegt keine aktuelle Rückmeldung zu Beschwerden vor. Ergänze deinen Gesundheitsstatus, bevor du einen weiteren Referenztest erwägst.' };
  }
  return { status: 'clear', repeatAllowed: true,
    message: 'Für heute hast du keine aktuellen Beschwerden angegeben. Bei neu auftretenden Beschwerden den Test unterbrechen und den Gesundheitsstatus aktualisieren.' };
}

function periodSummary(days, history, exerciseIds) {
  if (!days.length) return null;
  const from = localDayBoundary(days[0].date);
  const to = localDayBoundary(days.at(-1).date, 1) - 1;
  const summarize = (items) => ({
    median: recordedMedian(items), count: items.filter(Number.isFinite).length
  });
  const workoutLogs = history.filter(entry => entry.finishedAt >= from && entry.finishedAt <= to)
    .map(entry => (entry.logs ?? []).filter(log => !exerciseIds.size
      || exerciseIds.has(entry.items?.[Number(log.slot?.split(':')[0])]?.id))).filter(logs => logs.length);
  const logs = workoutLogs.flat();
  const durations = logs.map(log => log.duration).filter(value => Number.isFinite(value) && value > 0);
  return {
    from, to, measurements: days.length,
    performance: summarize(days.map(point => point.value)), sleep: summarize(days.map(point => point.sleep)),
    effort: summarize(days.map(point => point.effort)), recovery: summarize(days.map(point => point.recovery)),
    reserve: summarize(days.map(point => point.reserve)),
    training: {
      sessions: workoutLogs.length, sets: logs.length, seconds: durations.reduce((sum, value) => sum + value, 0), timed: durations.length,
      effort: summarize(logs.map(log => log.effort))
    }
  };
}

function sideComparison(goal, points, recent) {
  if (!recent?.side) return null;
  const pairs = new Map();
  for (const point of points) {
    if (!point.side || !sameReference(goal, { ...point, side: recent.side }, recent)) continue;
    const key = localDayBoundary(point.date);
    if (!pairs.has(key)) pairs.set(key, { left: [], right: [] });
    pairs.get(key)[point.side]?.push(point.value);
  }
  const comparisons = [...pairs.entries()].flatMap(([date, { left, right }]) =>
    left.length && right.length ? [{ date, left: median(left), right: median(right) }] : []);
  if (comparisons.length < 3) return { count: comparisons.length };
  const last = comparisons.slice(-3);
  const gaps = last.map(pair => pair.left - pair.right);
  return {
    count: comparisons.length, last, gap: median(gaps),
    consistent: Number.isFinite(goal.tolerance) && (gaps.every(gap => gap >= goal.tolerance) || gaps.every(gap => gap <= -goal.tolerance))
  };
}

export function withProfileWeight(goal, records) {
  if (goal.metric !== 'bodyWeight' || goal.measurementSource !== 'profile') return goal;
  return { ...goal, records: records.filter(record => Number.isFinite(record.values.weight)).map(record => ({
    id: 'profile-weight-' + record.date,
    date: new Date(record.date + 'T12:00:00').getTime(),
    values: { bodyWeight: record.values.weight },
    variant: '', conditions: '', source: 'profile'
  })) };
}

export function goalAnalysis(goal, { now = Date.now(), history = [] } = {}) {
  const metric = goalMetric(goal);
  const points = goal.records.flatMap(record => {
    const value = referenceValue(goal.metric, record.values);
    return value == null ? [] : [{ ...record, value }];
  }).sort((a, b) => a.date - b.date);
  const recent = points.at(-1);
  const comparisonMissing = recent ? referenceRequirements(goal, recent) : [];
  // A changed, interrupted or undocumented test starts a new segment. The raw chart keeps all values.
  const selected = points.filter(point => (point.side ?? '') === (recent?.side ?? ''));
  const segment = selected.slice(selected.findLastIndex(point => !sameReference(goal, point, recent)) + 1);
  const days = new Map();
  for (const point of segment) {
    const key = localDayBoundary(point.date);
    if (!days.has(key)) days.set(key, []);
    days.get(key).push(point);
  }
  const daily = [...days.values()].map(samples => ({
    date: samples[0].date, value: median(samples.map(sample => sample.value)),
    effort: recordedMedian(samples.map(sample => sample.effort ?? sample.values.steadyEffort)),
    reserve: recordedMedian(samples.map(sample => sample.values.reserve ?? sample.extras?.reserve)),
    recovery: recordedMedian(samples.map(sample => sample.recovery)),
    sleep: recordedMedian(samples.map(sample => sample.sleep))
  }));
  const enough = daily.length >= 6 && daily.at(-1).date - daily[0].date >= 21 * day;
  const early = enough ? median(daily.slice(0, 3).map(point => point.value)) : null;
  const late = enough ? median(daily.slice(-3).map(point => point.value)) : null;
  const delta = enough ? late - early : null;
  const directional = metric.direction !== 0 && Number.isFinite(goal.tolerance);
  const sample = daily.length > 60 ? Array.from({ length: 60 }, (_, index) =>
    daily[Math.round(index * (daily.length - 1) / 59)]) : daily;
  const rate = enough ? forecastRate(sample) : 0;
  const offset = enough ? median(daily.map(point => point.value - rate * (point.date - daily[0].date))) : 0;
  const noise = enough ? median(daily.map(point => Math.abs(point.value - offset - rate * (point.date - daily[0].date)))) : 0;
  const tolerance = Math.max(goal.tolerance, noise * 2);
  const trend = !enough ? 'waiting' : !directional ? 'context'
    : Math.abs(delta) <= tolerance ? 'stable' : delta * metric.direction > 0 ? 'improving' : 'declining';
  const recentContext = daily.slice(-3);
  const initialContext = daily.slice(0, 3);
  const context = (read) => [...recentContext, ...initialContext].every(point => Number.isFinite(read(point)))
    && initialContext.length === 3 && recentContext.length === 3
    ? { first: median(initialContext.map(read)), last: median(recentContext.map(read)) } : null;
  const effort = enough ? context(point => point.effort) : null;
  const reserve = enough ? context(point => point.reserve) : null;
  const recovery = enough ? context(point => point.recovery) : null;
  const exerciseIds = new Set(goal.programId ? [] : goal.exerciseIds ?? []);
  const planHistory = entriesForProgram(history, goal.programId);
  const alignedPeriods = {
    scope: exerciseIds.size ? 'goal' : 'all',
    first: enough ? periodSummary(initialContext, planHistory, exerciseIds) : null,
    last: periodSummary(recentContext, planHistory, exerciseIds)
  };
  const effortIncrease = trend === 'stable' && effort != null && effort.last - effort.first >= 2;
  const reservesDecline = trend === 'stable' && reserve != null && reserve.first - reserve.last >= 2;

  let forecast = null;
  let forecastValidation = null;
  if (daily.length >= 10 && enough && directional) {
    const horizon = 7 * day;
    forecastValidation = forecastBacktest(daily, { maxCases: 60, trainingWindow: 60 });
    const cases = forecastValidation?.cases ?? [];
    const last = daily.at(-1);
    const errors = cases.map(entry => Math.abs(forecastValidation.selected === 'trend' ? entry.error : entry.baselineError));
    const error = Math.max(goal.tolerance, ...errors);
    const value = forecastValidation ? applyForecastMethod(forecastValidation, daily.slice(-60), horizon) : last.value;
    if (errors.length >= 5 && last.date - daily[0].date >= 35 * day
      && error <= Math.max(tolerance * 2, Math.abs(delta))) {
      const minimum = ['fade', 'custom'].includes(goal.metric) ? -Infinity : 0;
      const maximum = goal.metric === 'success' ? 100 : Infinity;
      if (value >= minimum && value <= maximum) {
        forecast = { value, low: Math.max(minimum, value - error), high: Math.min(maximum, value + error),
          date: last.date + horizon, checks: errors.length, method: forecastValidation.selected };
      }
    }
  }

  const forecastStale = Boolean(forecast && localDayBoundary(forecast.date) < localDayBoundary(now));
  return { points, comparisonPoints: segment, side: sideComparison(goal, points, recent), count: daily.length, trend, delta, tolerance, effort, reserve,
    recovery, effortIncrease, reservesDecline, forecast: forecastStale ? null : forecast, forecastStale, forecastValidation, comparisonMissing, alignedPeriods };

}

export function fitnessEvidence(goal, points, now) {
  const version = goal.protocolVersions?.at(-1)?.version ?? 1;
  // Reference records store calendar dates at noon UTC, even when entered earlier that day.
  const today = new Date(now);
  const dayNumber = Math.floor(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / day);
  const ageInDays = date => dayNumber - Math.floor(date / day);
  const currentProtocol = entry => ageInDays(entry.date) >= 0 && (entry.protocolVersion ?? 1) === version;
  const point = points.findLast(currentProtocol);
  const latestAttempt = goal.records.filter(currentProtocol)
    .reduce((latest, entry) => !latest || entry.date >= latest.date ? entry : latest, null);
  if (latestAttempt && disruptedHealth.includes(latestAttempt.healthStatus) && (!point || latestAttempt.date >= point.date)) {
    return { status: 'interrupted', point: point?.id === latestAttempt.id ? point : null,
      ageDays: ageInDays(latestAttempt.date) };
  }
  if (!point) return { status: 'unmeasured' };

  const base = { point, ageDays: ageInDays(point.date) };
  const missing = referenceRequirements(goal, point);
  if (missing.length) return { ...base, status: 'incomplete', missing };
  if (!point.conditions?.trim() && !testTextFields.some(field => textTestValue(point, field))) {
    return { ...base, status: 'incomplete', missing: ['Bedingungen oder Messaufbau'] };
  }
  if (!Number.isInteger(goal.validForDays)) return { ...base, status: 'undated' };
  if (base.ageDays >= goal.validForDays) return { ...base, status: 'expired' };

  const direction = goalMetric(goal).direction;
  const targetReached = direction && Number.isFinite(goal.target)
    ? (point.value - goal.target) * direction >= 0
    : null;
  return { ...base, status: 'documented', targetReached };
}

export function rangeStatus(range, value) {
  if (value < range.minimum) return 'Zu wenig laut persönlicher Untergrenze';
  if (value > range.maximum) return 'Zu viel laut persönlicher Obergrenze';
  if (value >= range.idealLow && value <= range.idealHigh) return 'Optimal im persönlichen Zielbereich';
  return 'Genug laut persönlichem Bereich';
}
