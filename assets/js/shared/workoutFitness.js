const present = value => Number.isFinite(value);
const day = 86400000;
const positive = value => present(value) && value > 0;
const total = (sets, key) => sets.reduce((sum, set) => sum + set[key], 0);
const all = (sets, key, valid = present) => sets.length > 0 && sets.every(set => valid(set[key]));
const weighted = (sets, key) => all(sets, key, positive) && all(sets, 'seconds', positive)
  ? sets.reduce((sum, set) => sum + set[key] * set.seconds, 0) / total(sets, 'seconds') : null;

function treadmillSpeed(sets, seconds) {
  if (!sets.every(set => set.treadmillPhases?.[0]?.at === 0 && set.treadmillPhases.every(phase => present(phase.speed)))) return null;
  const speedSeconds = sets.reduce((sum, set) => sum + set.treadmillPhases.reduce((distance, phase, index, phases) => {
    const end = phases[index + 1]?.at ?? set.seconds;
    return distance + phase.speed * (end - phase.at);
  }, 0), 0);
  return speedSeconds / seconds;
}

const observedLoad = set => set.deviceLoad?.value ?? set.weight;

function workload(observation) {
  const { sets } = observation;
  if (!sets.length) return null;
  if (all(sets, 'repetitions', positive) && sets.every(set => present(observedLoad(set)))) {
    return { type: 'strength', sets: sets.length, reps: total(sets, 'repetitions'),
      loads: sets.map(observedLoad), loadLabels: [...new Set(sets.map(set => set.deviceLoad?.label).filter(Boolean))], effort: all(sets, 'effort', positive) ? total(sets, 'effort') / sets.length : null, reserve: all(sets, 'reserve') ? sets.map(set => set.reserve) : null };
  }

  if (!all(sets, 'seconds', positive)) return null;
  const seconds = total(sets, 'seconds');
  const metres = all(sets, 'metres', positive) ? total(sets, 'metres') : null;
  return { type: 'timed', sets: sets.length, seconds, metres,
    speed: metres === null ? null : metres / seconds * 3.6,
    beltSpeed: treadmillSpeed(sets, seconds),
    deviceSpeed: sets.every(set => positive(set.devicePace?.value))
      ? sets.reduce((sum, set) => sum + set.devicePace.value * set.seconds, 0) / seconds : null,
    effort: weighted(sets, 'effort'),
    pulse: weighted(sets, 'heartRate'), power: weighted(sets, 'power'),
    ascent: all(sets, 'ascent') ? total(sets, 'ascent') : null };
}

function sameTreadmillGrade(first, second) {
  if (!first?.length || !second?.length) return !first?.length && !second?.length;
  return first[0].at === 0 && second[0].at === 0 && present(first[0].incline)
    && [...first, ...second].every(phase => phase.incline === first[0].incline);
}

function deviceConditions(set) {
  return Object.entries(set.deviceConditions ?? set.deviceMeasurements ?? {}).sort();
}

function sameConditions(current, previous) {
  if (!current.exerciseCompleted || !previous.exerciseCompleted || current.sets.length !== previous.sets.length
    || (current.sets.slice(1).some((set, index) => !present(set.restBefore) && !present(previous.sets[index + 1].restBefore))
      && (current.plannedRestSeconds ?? null) !== (previous.plannedRestSeconds ?? null))) return false;
  return current.sets.every((set, index) => {
    const other = previous.sets[index];
    return (Boolean(set.context) || Boolean(set.treadmillPhases?.length)) && set.context === other.context
      && JSON.stringify(deviceConditions(set)) === JSON.stringify(deviceConditions(other))
      && set.deviceLoad?.id === other.deviceLoad?.id
      && set.devicePace?.id === other.devicePace?.id
      && set.kind === other.kind && set.discipline === other.discipline
      && (index === 0 || (set.restBefore ?? null) === (other.restBefore ?? null))
      && set.ascent === other.ascent
      && sameTreadmillGrade(set.treadmillPhases, other.treadmillPhases);
  });
}

function comparison(latest, previous, current, previousWork) {
  if (latest.type !== previous.type || !sameConditions(current, previousWork)) return null;
  if (latest.type === 'strength') {
    const equalReps = current.sets.every((set, index) => set.repetitions === previousWork.sets[index].repetitions);
    const equalLoads = latest.loads.every((load, index) => load === previous.loads[index]);
    const equalReserve = latest.reserve && previous.reserve && latest.reserve.every((reserve, index) => reserve === previous.reserve[index]);
    if (equalReps && equalReserve) return 'loadAtReps';
    if (equalLoads && equalReserve) return 'repsAtLoad';
    if (equalReps && equalLoads) return 'repeatedStrengthDose';
    if (equalReps) return 'loadAtRecordedReps';
    if (equalLoads) return 'repsAtRecordedLoad';
    return null;
  }

  if (latest.metres !== null && latest.pulse !== null && previous.pulse !== null && latest.metres === previous.metres
    && current.sets.every((set, index) => set.metres === previousWork.sets[index].metres)) return 'paceAndPulse';

  if (latest.beltSpeed !== null && previous.beltSpeed !== null
    && current.sets.every((set, index) => set.seconds === previousWork.sets[index].seconds)) return 'beltSpeedAtDuration';

  if (latest.power !== null && previous.power !== null
    && current.sets.every((set, index) => set.seconds === previousWork.sets[index].seconds)) return 'powerAtDuration';

  if (latest.metres !== null && latest.metres === previous.metres
    && current.sets.every((set, index) => set.metres === previousWork.sets[index].metres)) return 'paceAtDistance';

  if (latest.deviceSpeed !== null && previous.deviceSpeed !== null
    && current.sets.every((set, index) => set.seconds === previousWork.sets[index].seconds)) return 'deviceSpeedAtDuration';

  if (current.sets.every((set, index) => set.seconds === previousWork.sets[index].seconds
    && set.metres === previousWork.sets[index].metres)) return 'repeatedTimedDose';

  return null;
}

function observedChange(current, past, basis) {
  if (basis === 'loadAtReps' || basis === 'loadAtRecordedReps') {
    const changes = current.loads.map((load, index) => load - past.loads[index]);
    if (changes.some(change => change > 0) && changes.every(change => change >= 0)) return 'higherLoad';
    if (changes.some(change => change < 0) && changes.every(change => change <= 0)) return 'lowerLoad';
    return changes.some(change => change !== 0) ? 'variedLoad' : 'sameLoad';
  }
  if (basis === 'repsAtLoad' || basis === 'repsAtRecordedLoad') return current.reps > past.reps ? 'moreReps' : current.reps < past.reps ? 'fewerReps' : 'sameReps';
  if (basis === 'paceAndPulse') {
    if (Math.round(current.pulse) < Math.round(past.pulse) && current.speed >= past.speed) return 'lowerPulse';
    if (Math.round(current.pulse) > Math.round(past.pulse) && current.speed <= past.speed) return 'higherPulse';
    if (Math.round(current.pulse) === Math.round(past.pulse) && current.speed !== past.speed) {
      return current.speed > past.speed ? 'fasterSamePulse' : 'slowerSamePulse';
    }
    return 'jointReading';
  }
  if (basis === 'beltSpeedAtDuration') {
    return current.beltSpeed > past.beltSpeed ? 'higherBeltSpeed' : current.beltSpeed < past.beltSpeed ? 'lowerBeltSpeed' : 'sameBeltSpeed';
  }
  if (basis === 'deviceSpeedAtDuration') {
    return current.deviceSpeed > past.deviceSpeed ? 'higherDeviceSpeed' : current.deviceSpeed < past.deviceSpeed ? 'lowerDeviceSpeed' : 'sameDeviceSpeed';
  }
  if (basis === 'powerAtDuration') return current.power > past.power ? 'higherPower' : current.power < past.power ? 'lowerPower' : 'samePower';
  if (basis === 'paceAtDistance') return current.speed > past.speed ? 'faster' : current.speed < past.speed ? 'slower' : 'sameSpeed';
  return 'doseOnly';
}

const comparisonMetrics = {
  loadAtReps: ['effort'],
  loadAtRecordedReps: ['effort'],
  repsAtRecordedLoad: ['reps', 'effort'],
  repsAtLoad: ['reps', 'effort'],
  repeatedStrengthDose: ['effort'],
  paceAndPulse: ['speed', 'pulse', 'effort'],
  paceAtDistance: ['speed', 'effort'],
  beltSpeedAtDuration: ['beltSpeed', 'pulse', 'effort'],
  powerAtDuration: ['power', 'pulse', 'effort'],
  deviceSpeedAtDuration: ['deviceSpeed', 'pulse', 'effort'],
  repeatedTimedDose: ['seconds', 'pulse', 'effort'],
};

function range(values) {
  return values.reduce((result, value) => ({ min: Math.min(result.min, value), max: Math.max(result.max, value) }),
    { min: Infinity, max: -Infinity });
}

function direction(current, previous) {
  if (current.min > previous.max) return 'above';
  if (current.max < previous.min) return 'below';
  return 'overlap';
}

function sequence(sets) {
  const recoveries = sets.slice(1).map(set => set.restBefore);
  const pauses = recoveries.filter(present);
  const missingPauses = recoveries.length - pauses.length;
  let finish = null;
  if (sets.length >= 4 && missingPauses === 0) {
    const watts = all(sets, 'power', positive) && sets.every(set => set.seconds === sets[0].seconds);
    const pace = all(sets, 'metres', positive) && all(sets, 'seconds', positive)
      && sets.every(set => set.metres === sets[0].metres && set.ascent === sets[0].ascent);
    if (watts || pace) {
      const values = sets.map(set => watts ? set.power : set.metres / set.seconds * 3.6);
      const earlier = range(values.slice(0, -2));
      const last = range(values.slice(-2));
      finish = { key: watts ? 'power' : 'speed', earlier, last, direction: direction(last, earlier) };
    }
  }
  return { pauses, missingPauses, finish };
}

function cohortKey(current, basis) {
  const { sets } = current.observation;
  return JSON.stringify([basis, sets.map((set, index) => [
    set.kind, set.discipline, set.context, deviceConditions(set), set.deviceLoad?.id, set.devicePace?.id, set.ascent, set.treadmillPhases?.[0]?.incline,
    index > 0 ? set.restBefore : null,
    index > 0 && !present(set.restBefore) ? current.observation.plannedRestSeconds : null,
    ['loadAtReps', 'loadAtRecordedReps', 'repeatedStrengthDose'].includes(basis) ? set.repetitions : null,
    ['repsAtLoad', 'repsAtRecordedLoad', 'repeatedStrengthDose'].includes(basis) ? observedLoad(set) : null,
    basis === 'loadAtReps' || basis === 'repsAtLoad' ? set.reserve : null,
    ['paceAndPulse', 'paceAtDistance', 'repeatedTimedDose'].includes(basis) ? set.metres : null,
    ['powerAtDuration', 'beltSpeedAtDuration', 'deviceSpeedAtDuration', 'repeatedTimedDose'].includes(basis) ? set.seconds : null,
  ])]);
}

function unitCount(entries) {
  return new Set([...entries].map(entry => entry.observation.sessionIndex ?? entry)).size;
}

function demonstratedCapacity(entries) {
  const first = entries[0];
  const units = unitCount(entries);
  const completed = entries.every(entry => entry.observation.exerciseCompleted);
  const pausesKnown = entries.every(entry => !entry.sequence.missingPauses);
  const pauses = entries.flatMap(entry => entry.sequence.pauses);
  const finishes = entries.map(entry => entry.sequence.finish);
  const hasComparableFinishes = pausesKnown && finishes.every(finish => finish?.key && finish.key === finishes[0]?.key);
  let status = completed && units >= 2 ? 'repeated' : 'single';
  if (status === 'repeated' && hasComparableFinishes) {
    if (finishes.every(finish => finish.last.min >= finish.earlier.min && finish.last.max <= finish.earlier.max)) {
      status = 'sustained';
    } else if (finishes.every(finish => finish.direction === 'below')) {
      status = 'lateDrop';
    } else {
      status = 'varied';
    }
  }

  return {
    status,
    units,
    completed,
    sets: first.metrics.sets,
    seconds: entries.every(entry => present(entry.metrics.seconds)) ? range(entries.map(entry => entry.metrics.seconds)) : null,
    metres: entries.every(entry => present(entry.metrics.metres)) ? range(entries.map(entry => entry.metrics.metres)) : null,
    repetitions: first.metrics.type === 'strength' ? range(entries.map(entry => entry.metrics.reps)) : null,
    loads: first.metrics.type === 'strength' ? first.metrics.loads : null,
    loadLabels: first.metrics.loadLabels ?? [],
    intensity: ['power', 'speed', 'beltSpeed', 'deviceSpeed', 'pulse', 'effort'].flatMap(key => {
      const values = entries.map(entry => entry.metrics[key]);
      return values.every(present) ? [{ key, values: range(values) }] : [];
    }),
    pausesKnown,
    pauses: pauses.length ? range(pauses) : null,
    key: hasComparableFinishes ? finishes[0].key : null,
    last: hasComparableFinishes ? range(finishes.flatMap(finish => [finish.last.min, finish.last.max])) : null,
    entries: entries.map(entry => entry.observation),
  };
}

function sameCapacityTask(latest, previous) {
  if (latest.metrics.type !== previous.metrics.type || !sameConditions(latest.observation, previous.observation)) return false;
  return latest.observation.sets.every((set, index) => {
    const other = previous.observation.sets[index];
    if (latest.metrics.type === 'strength') return observedLoad(set) === observedLoad(other) && set.repetitions === other.repetitions;
    if (latest.metrics.power !== null || previous.metrics.power !== null) return set.seconds === other.seconds;
    if (present(set.metres) && present(other.metres)) return set.metres === other.metres;
    return set.seconds === other.seconds;
  });
}

function cohortEvidence({ basis, recent, prior }) {
  const readings = comparisonMetrics[basis].flatMap(key => {
    const currentValues = [...recent].map(entry => entry.metrics[key]);
    const priorValues = [...prior].map(entry => entry.metrics[key]);
    if (!currentValues.every(present) || !priorValues.every(present)) return [];
    const current = range(currentValues);
    const previous = range(priorValues);
    return [{ key, current, previous, direction: direction(current, previous) }];
  });
  const loads = ['loadAtReps', 'loadAtRecordedReps'].includes(basis) ? [...recent][0].metrics.loads.map((_, index) => {
    const current = range([...recent].map(entry => entry.metrics.loads[index]));
    const previous = range([...prior].map(entry => entry.metrics.loads[index]));
    return { key: 'load', set: index + 1, current, previous, direction: direction(current, previous) };
  }) : [];
  return { basis, capacity: demonstratedCapacity([...recent]), recentUnits: unitCount(recent), priorUnits: unitCount(prior),
    readings: [...readings, ...loads], pausesKnown: [...recent, ...prior].every(entry => !entry.sequence.missingPauses),
    recentEntries: [...recent].map(entry => entry.observation),
    priorEntries: [...prior].map(entry => entry.observation),
    recurringFinishUnits: unitCount(new Set([...recent].filter(entry => {
      const finish = entry.sequence.finish;
      return finish && finish.last.min >= finish.earlier.min && finish.last.max <= finish.earlier.max;
    }))),
    recordedPauses: [...recent].flatMap(entry => entry.sequence.pauses) };
}

function recurringChanges(sessions, now) {
  const prior = sessions.filter(entry => entry.at > now - 14 * day && entry.at <= now - 7 * day);
  const recent = sessions.filter(entry => entry.at > now - 7 * day);
  const matchedPrior = new Set();
  const matchedRecent = new Set();
  const pairs = [];
  const cohorts = new Map();
  for (const current of recent) {
    for (const previous of prior) {
      const basis = comparison(current.metrics, previous.metrics, current.observation, previous.observation);
      if (!basis) continue;

      const key = cohortKey(current, basis);
      if (!cohorts.has(key)) cohorts.set(key, { basis, recent: new Set(), prior: new Set() });
      const cohort = cohorts.get(key);
      cohort.recent.add(current);
      cohort.prior.add(previous);
      matchedRecent.add(current);
      matchedPrior.add(previous);
      pairs.push({
        from: previous.at,
        to: current.at,
        basis,
        change: observedChange(current.metrics, previous.metrics, basis),
      });
    }
  }

  return { pairs, evidence: [...cohorts.values()].map(cohortEvidence), matchedPrior: matchedPrior.size, matchedRecent: matchedRecent.size,
    unmatchedPrior: prior.length - matchedPrior.size, unmatchedRecent: recent.length - matchedRecent.size };
}

export function workoutFitness(activity, now) {
  const entries = (activity?.observations ?? []).filter(observation => observation.at <= now && observation.sets.length);
  const sessions = entries.flatMap(observation => {
    const metrics = workload(observation);
    return metrics ? [{ at: observation.at, observation, metrics, sequence: sequence(observation.sets) }] : [];
  }).sort((a, b) => b.at - a.at);

  const latest = sessions[0];
  if (!entries.length) return null;
  const comparable = sessions.slice(1).flatMap(entry => {
    if (entry.observation.sessionIndex != null && entry.observation.sessionIndex === latest.observation.sessionIndex) return [];
    const basis = comparison(latest.metrics, entry.metrics, latest.observation, entry.observation);
    return basis ? [{ ...entry, basis, change: observedChange(latest.metrics, entry.metrics, basis) }] : [];
  });

  const period = (start, end) => {
    const withinPeriod = entries.filter(entry => entry.at > start && entry.at <= end);
    const sets = withinPeriod.flatMap(entry => entry.sets);
    const measuredMetres = sets.filter(set => present(set.metres));
    const measuredSeconds = sets.filter(set => present(set.seconds));
    return {
      sessions: new Set(withinPeriod.map(entry => entry.sessionIndex ?? entry)).size,
      sets: sets.length,
      metres: measuredMetres.length ? total(measuredMetres, 'metres') : null,
      seconds: measuredSeconds.length ? total(measuredSeconds, 'seconds') : null,
    };
  };

  const recentTask = latest?.at > now - 14 * day
    ? [latest, ...sessions.slice(1).filter(entry => entry.at > now - 14 * day && sameCapacityTask(latest, entry))]
    : [];
  return { latest, comparable, sessions, capacity: recentTask.length ? demonstratedCapacity(recentTask) : null, recurring: recurringChanges(sessions, now), recent: period(now - 7 * day, now),
    preceding: period(now - 14 * day, now - 7 * day) };
}
