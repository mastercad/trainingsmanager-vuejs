export function exercisePosition(exercise) {
  return { floor: exercise?.setupPosition === 'floor', eachSide: exercise?.targetPerSide === true };
}

export function setupText(exercise) {
  return {
    standing: 'Du führst die Übung im Stehen aus.',
    floor: 'Du gehst für diese Übung auf den Boden.',
    seated: 'Du führst die Übung im Sitzen aus.',
    bench: 'Du übst an oder auf einer Trainingsbank.',
    supported: 'Du stützt dich auf oder am Gerät ab.',
    flexible: 'Du kannst eine passende Ausgangsposition wählen.'
  }[exercise?.setupPosition] ?? '';
}

export function beginnerMeasure(item) {
  const { eachSide } = exercisePosition(item);
  if (item.duration != null) {
    const minutes = Math.floor(item.duration / 60);
    const seconds = item.duration % 60;
    const time = [minutes && minutes + (minutes === 1 ? ' Minute' : ' Minuten'),
      seconds && seconds + (seconds === 1 ? ' Sekunde' : ' Sekunden')].filter(Boolean).join(' ');
    return (time || '0 Sekunden') + (eachSide ? ' pro Seite' : '');
  }

  return item.reps + (item.reps === 1 ? ' Wiederholung' : ' Wiederholungen') + (eachSide ? ' pro Seite' : '');
}
