/* eslint-env jest */
import { applyForecastMethod, forecastBacktest } from '../../shared/forecastBacktest';

const week = 7 * 86400000;
const observations = values => values.map((value, index) => ({ date: index * week, value }));

it('keeps the previous result when a trend does not improve the prior errors', () => {
  const points = observations([200, 190, 210, 190, 210, 190, 210, 190, 210, 190]);
  const validation = forecastBacktest(points);
  expect(validation.selected).toBe('last');
  expect(applyForecastMethod(validation, points)).toBe(190);
});

it('evaluates only against the measurements available on each forecast date', () => {
  const points = observations([180, 181, 182, 183, 184, 185, 186, 187, 188, 189, 250]);
  const validation = forecastBacktest(points);
  expect(validation.cases[0]).toMatchObject({ predicted: 185, baseline: 184, origin: 4 * week, date: 5 * week });
  expect(validation.cases.at(-1)).toMatchObject({ predicted: 190, baseline: 189, error: 60 });
});

it('bounds interactive retrospective checks on long histories', () => {
  const points = Array.from({ length: 1000 }, (_, index) => ({
    date: Date.UTC(2020, 0, 1) + index * 86400000,
    value: 100 + index
  }));
  const result = forecastBacktest(points, { maxCases: 60, trainingWindow: 60 });
  expect(result.cases).toHaveLength(60);
  expect(result.cases[0].date).toBe(points.at(-60).date);
  expect(result.cases[0].predicted).toBe(points.at(-60).value);
});
