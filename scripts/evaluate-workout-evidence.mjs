// Feed anonymized chronological 20-minute power series from extract-goldencheetah-power.py.
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../assets/js/shared/workoutFitness.js', import.meta.url), 'utf8');
const { workoutFitness } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const input = [];
for await (const chunk of process.stdin) input.push(chunk);
const series = JSON.parse(Buffer.concat(input));
if (process.argv[2] === 'strength') {
  const count = {
    sessions: series.length, sets: series.reduce((sum, entry) => sum + entry.sets.length, 0),
    sessionsWithMatchedHistory: 0, withMatchedHistoryAcrossPhases: 0,
    earlierComparableAttempts: 0, comparisonsWithMatchedReserve: 0,
    comparisonsWithUnknownOrDifferentReserve: 0, repeatedExactlyRecordedWorkload: 0,
    nextRecordedSameTaskChecks: 0, nextTaskWithinRecentLoadRange: 0,
  };
  for (let index = 0; index < series.length; index++) {
    const current = series[index];
    const report = workoutFitness({ observations: series.slice(0, index + 1) }, current.at);
    if (!report.comparable.length) continue;
    count.sessionsWithMatchedHistory++;
    count.earlierComparableAttempts += report.comparable.length;
    if (report.comparable.some(entry => entry.observation.workoutPhase !== current.workoutPhase)) count.withMatchedHistoryAcrossPhases++;
    count.comparisonsWithMatchedReserve += report.comparable.filter(entry => ['loadAtReps', 'repsAtLoad'].includes(entry.basis)).length;
    count.comparisonsWithUnknownOrDifferentReserve += report.comparable.filter(entry => ['loadAtRecordedReps', 'repsAtRecordedLoad'].includes(entry.basis)).length;
    if (report.capacity?.units >= 2) count.repeatedExactlyRecordedWorkload++;

    const sameTask = entry => entry.sets.length === current.sets.length && entry.sets.every((set, position) =>
      set.context === current.sets[position].context && set.repetitions === current.sets[position].repetitions);
    const next = series[index + 1] ? series.slice(index + 1).find(sameTask) : null;
    const recent = series.slice(0, index + 1).filter(entry => entry.at > current.at - 14 * 86400000 && sameTask(entry));
    if (!next || next.at > current.at + 14 * 86400000 || recent.length < 2) continue;
    count.nextRecordedSameTaskChecks++;
    if (next.sets.every((set, position) => {
      const weights = recent.map(entry => entry.sets[position].weight);
      return set.weight >= Math.min(...weights) && set.weight <= Math.max(...weights);
    })) count.nextTaskWithinRecentLoadRange++;
  }
  console.log(JSON.stringify(count, null, 2));
  process.exit(0);
}

const day = 86400000;
const counts = {
  series: series.length, seriesWithChecks: 0, checks: 0, withinRecentRange: 0,
  outsideRecentRange: 0, disjointDirectionalRanges: 0, nextOnSameSideOfPriorRange: 0,
  nextPowerAbsoluteErrorFromLast: 0
};

for (const { points } of series) {
  let checked = false;
  const observations = points.map(({ date, value }, sessionIndex) => ({
    at: date, sessionIndex, exerciseCompleted: true,
    sets: [{ seconds: 1200, power: value, context: 'Aufgezeichneter 20-Minuten-Leistungswert', kind: 'cardio', discipline: 'cycle' }],
  }));
  for (let index = 1; index < points.length - 1; index++) {
    const current = points[index];
    const next = points[index + 1];
    if (next.date <= current.date || next.date > current.date + 7 * day) continue;

    const history = observations.slice(0, index + 1).filter(entry => entry.at > current.date - 14 * day);
    const report = workoutFitness({ observations: history }, current.date);
    const evidence = report?.recurring.evidence.find(entry =>
      entry.basis === 'powerAtDuration' && entry.recentUnits >= 2 && entry.priorUnits >= 2);
    const power = evidence?.readings.find(reading => reading.key === 'power');
    if (!power) continue;

    checked = true;
    counts.checks++;
    if (next.value >= power.current.min && next.value <= power.current.max) counts.withinRecentRange++;
    else counts.outsideRecentRange++;
    if (power.direction !== 'overlap') {
      counts.disjointDirectionalRanges++;
      if ((power.direction === 'above' && next.value > power.previous.max)
        || (power.direction === 'below' && next.value < power.previous.min)) {
        counts.nextOnSameSideOfPriorRange++;
      }
    }
    counts.nextPowerAbsoluteErrorFromLast += Math.abs(next.value - current.value);
  }
  if (checked) counts.seriesWithChecks++;
}

const { nextPowerAbsoluteErrorFromLast, ...results } = counts;
console.log(JSON.stringify({ ...results,
  lastValueMeanAbsoluteError: counts.checks ? nextPowerAbsoluteErrorFromLast / counts.checks : null
}, null, 2));
