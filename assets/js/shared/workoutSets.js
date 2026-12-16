import { exercisePosition } from './exercisePresentation';

export function plannedWorkoutSets(session) {
  return session?.items.flatMap((exercise, exerciseIndex) =>
    Array.from({ length: exercise.sets }, (_, index) => ({
      id: exerciseIndex + ':' + (index + 1), exercise, exerciseIndex, position: index + 1
    }))
  ) ?? [];
}

export function estimateWorkoutMinutes(unit) {
  const planned = plannedWorkoutSets(unit);
  const seconds = planned.reduce((total, { exercise, exerciseIndex }, index) => {
    const next = planned[index + 1];
    const transition = next && next.exerciseIndex !== exerciseIndex ? 15 : 0;
    const recovery = next ? Math.max(exercise.rest, transition) : 0;
    const sides = exercisePosition(exercise).eachSide ? 2 : 1;
    const tempo = (exercise.lift ?? 0) + (exercise.hold ?? 0) + (exercise.lower ?? 0);
    return total + (exercise.duration || exercise.reps * (tempo || 3)) * sides + recovery;
  }, 0);
  return planned.length ? Math.max(1, Math.ceil(seconds / 60)) : 0;
}

export function upgradeWorkout(session) {
  if (!session) return null;
  const planned = plannedWorkoutSets(session);
  return {
    ...session,
    logs: session.logs.map((log, index) => log.slot ? log : { ...log, slot: planned[index]?.id }),
    skipped: session.skipped ?? []
  };
}

export function currentWorkoutSet(session) {
  const resolved = new Set([...(session?.skipped ?? []), ...(session?.logs.map(log => log.slot) ?? [])]);
  return plannedWorkoutSets(session).find(set => !resolved.has(set.id));
}

export function targetDuration(exercise) {
  return exercise.duration * (exercisePosition(exercise).eachSide ? 2 : 1);
}

export function defaultsForSet(session, set) {
  const previous = session?.logs.filter(log => log.slot?.split(':')[0] === String(set?.exerciseIndex)).at(-1);
  if (set?.exercise.duration != null) {
    return { reps: null, duration: previous?.duration ?? targetDuration(set.exercise), distance: previous?.distance ?? set.exercise.distance ?? null, weight: 0, effort: null };
  }
  return { reps: previous?.reps ?? set?.exercise.reps ?? 8, weight: previous?.weight ?? set?.exercise.weight ?? 0, effort: null };
}

export function measureText(item) {
  if (item.duration == null) return item.reps + ' Wdh.';
  const duration = item.duration + ' s';
  return item.distance == null ? duration : duration + ' · ' + item.distance.toLocaleString('de-DE') + ' m';
}
