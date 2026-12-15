const day = 86400000;

function mean(values) {
  return values.reduce((total, value) => total + value, 0) / values.length;
}

export function forecastRate(points) {
  const slopes = points.flatMap((first, index) => points.slice(index + 1)
    .map(last => (last.value - first.value) / (last.date - first.date))).sort((a, b) => a - b);
  return (slopes[Math.floor((slopes.length - 1) / 2)] + slopes[Math.ceil((slopes.length - 1) / 2)]) / 2;
}

export function forecastBacktest(points, { maxCases = Infinity, trainingWindow = Infinity } = {}) {
  const start = Math.max(5, points.length - maxCases);
  const cases = points.slice(start).flatMap((actual, index) => {
    let origin = start + index - 1;
    while (origin >= 0 && actual.date - points[origin].date < 5 * day) origin--;
    const last = points[origin];
    if (!last || actual.date - last.date > 9 * day) return [];
    const training = points.slice(Math.max(0, origin + 1 - trainingWindow), origin + 1);
    if (training.length < 5) return [];
    const predicted = last.value + forecastRate(training) * (actual.date - last.date);
    return [{ date: actual.date, origin: last.date, actual: actual.value, predicted, baseline: last.value, error: actual.value - predicted,
      baselineError: actual.value - last.value }];
  });
  if (!cases.length) return null;
  const meanAbsoluteError = mean(cases.map(entry => Math.abs(entry.error)));
  const baselineMeanAbsoluteError = mean(cases.map(entry => Math.abs(entry.baselineError)));
  const selected = meanAbsoluteError < baselineMeanAbsoluteError * 0.95 ? 'trend' : 'last';
  return { cases, meanAbsoluteError, baselineMeanAbsoluteError, selected, bias: mean(cases.map(entry => entry.error)) };
}

export function applyForecastMethod(validation, points, horizon = 7 * day) {
  const last = points.at(-1);
  return validation.selected === 'trend' ? last.value + forecastRate(points) * horizon : last.value;
}
