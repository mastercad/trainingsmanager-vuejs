import { comparePlannedWeeks, planReviewStep } from '../../shared/beginnerPlanReview';

const moment = Date.UTC(2026, 11, 16, 12);
const item = { id: 'legs', name: 'Kniebeuge', sets: 2, reps: 8, weight: 0, rest: 30 };
const unit = { id: 'same', name: 'Mein Training', days: [1, 2], items: [item] };
const plan = { id: 'p', units: [unit] };

it('shows changes to the dose and schedule without classifying an empty week as failure', () => {
  const review = comparePlannedWeeks([unit], [{ ...unit, days: [5], items: [{ ...item, reps: 10 }] }]);
  expect(review).toMatchObject({ oldMinutes: expect.any(Number), newMinutes: expect.any(Number) });
  expect(review.changes).toContain('Mein Training: andere Trainingstage');
  expect(review.changes).toContain('Kniebeuge: Wiederholungen 8 → 10');
  expect(comparePlannedWeeks([unit], [{ ...unit, days: [] }]).changes).toContain('Mein Training: in dieser Woche ohne Termin');
  expect(comparePlannedWeeks([unit], [unit]).changes).toEqual([]);
});

it('prioritises a logged stop over otherwise improving measurements', () => {
  const entries = [{ programId: 'p', finishedAt: moment, feedback: 'stopped', incomplete: true, logs: [] }];
  expect(planReviewStep({ plan, entries, schedule: [], goals: [], now: moment })).toMatchObject({ kind: 'stopped' });
});

it('uses a missing appointment independently from the performance data', () => {
  const result = planReviewStep({ plan, entries: [], goals: [], schedule: [{ unit, date: '2026-12-14' }], now: moment });
  expect(result.kind).toBe('missing');
  expect(result.reason).toMatch(/kein Ergebnis/i);
});

it('turns an insufficient comparison into a measurement step rather than a plateau verdict', () => {
  const entries = [{ programId: 'p', finishedAt: moment, logs: [{ reps: 8 }] }];
  const goals = [{ id: 'reference', name: 'Gleiche Kniebeuge', metric: 'reps', records: [] }];
  expect(planReviewStep({ plan, entries, goals, schedule: [], now: moment })).toMatchObject({ kind: 'measure' });
  expect(planReviewStep({ plan, entries, goals: [], schedule: [], now: moment })).toMatchObject({ kind: 'choose' });
});

it('points to the relevant measurement and reports missing comparison conditions', () => {
  const entries = [{ programId: 'p', finishedAt: moment, logs: [{ reps: 8 }] }];
  const goals = [{ id: 'reference', name: 'Gleiche Kniebeuge', discipline: 'strength', metric: 'reps',
    records: [{ date: moment, values: { reps: 8 } }] }];
  expect(planReviewStep({ plan, entries, goals, schedule: [], now: moment })).toMatchObject({
    kind: 'measure', measurements: [{ goalId: 'reference', title: 'Messbedingungen ergänzen' }]
  });
});

it('reports a documented goal value as reached independently of the stalled second goal', () => {
  const entries = [{ programId: 'p', finishedAt: moment, logs: [{ reps: 8 }] }];
  const goals = [
    { id: 'walk', name: 'Feste Gehstrecke', discipline: 'run', metric: 'time', target: 900, validForDays: 14,
      records: [{ date: moment, values: { seconds: 870, distance: 1500 }, conditions: 'Gleiche Strecke' }] },
    { id: 'strength', name: 'Gleiche Kniebeuge', discipline: 'strength', metric: 'reps', records: [] }
  ];
  expect(planReviewStep({ plan, entries, goals, schedule: [], now: moment })).toMatchObject({
    kind: 'measure', measurements: [
      { goalId: 'walk', title: 'Zielwert bei der letzten gültigen Messung erreicht' },
      { goalId: 'strength', title: 'Messwerte für dein Ziel prüfen' }
    ]
  });
});
