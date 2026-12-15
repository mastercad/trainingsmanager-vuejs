// Feed anonymized, chronological series as JSON on stdin. Each entry is { points: [{date, value}, ...] }.
import fs from 'node:fs/promises';
const source = await fs.readFile(new URL('../assets/js/shared/forecastBacktest.js', import.meta.url), 'utf8');
const { forecastBacktest } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));

const input = [];
for await (const chunk of process.stdin) input.push(chunk);
const series = JSON.parse(Buffer.concat(input));
const results = series.map(({ points }) => forecastBacktest(points)).filter(Boolean);
const cases = results.flatMap(result => result.cases);
const meanError = (entries, key) => entries.length
  ? entries.reduce((sum, entry) => sum + Math.abs(entry[key]), 0) / entries.length : null;
// Only errors available before the prediction date can select a method for an evaluation case.
const outOfSample = results.flatMap(({ cases: samples }) => samples.flatMap(entry => {
  const past = samples.filter(sample => sample.date <= entry.origin);
  if (past.length < 5) return [];
  const useTrend = meanError(past, 'error') < meanError(past, 'baselineError') * 0.95;
  return [{ selectedError: useTrend ? entry.error : entry.baselineError, baselineError: entry.baselineError, trendError: entry.error }];
}));
console.log(JSON.stringify({
  series: series.length, seriesWithChecks: results.length, cases: cases.length, fixedTrendMAE: meanError(cases, 'error'),
  carryForwardMAE: meanError(cases, 'baselineError'), independentSelectionCases: outOfSample.length,
  selectedMethodMAE: meanError(outOfSample, 'selectedError'), matchedBaselineMAE: meanError(outOfSample, 'baselineError'),
  matchedFixedTrendMAE: meanError(outOfSample, 'trendError')
}, null, 2));
