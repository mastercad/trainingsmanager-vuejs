import { entriesForProgram } from './planProgress';

const weightProtocol = 'Verwende möglichst dieselbe Waage und ähnliche Messbedingungen. Halte die Messung getrennt von deinem Trainingsprotokoll fest.';

export const referenceTemplates = [
  { id: 'weight', discipline: 'wellbeing', metric: 'bodyWeight', name: 'Körpergewicht beobachten', protocol: weightProtocol },
  { id: 'weight-loss', discipline: 'wellbeing', metric: 'bodyWeight', name: 'Gewicht reduzieren', protocol: weightProtocol, weightDirection: -1 },
  { id: 'weight-gain', discipline: 'wellbeing', metric: 'bodyWeight', name: 'Gewicht zulegen', protocol: weightProtocol, weightDirection: 1 },
  { id: 'mobility', discipline: 'wellbeing', metric: 'custom', customLabel: 'Bewegungsreichweite', customUnit: 'cm', customDirection: 0, name: 'Bewegungsreichweite beobachten', protocol: 'Wähle eine Bewegung und einen festen Bezugspunkt. Notiere Ausgangsposition, Seite und wie du den Abstand misst. Wiederhole die Messung nach derselben Vorgabe.' },
  { id: 'stretch', discipline: 'wellbeing', metric: 'custom', customLabel: 'Dauer der Dehnposition', customUnit: 's', customDirection: 0, name: 'Dehnposition dokumentieren', protocol: 'Notiere die gewählte Position, Seite und Unterstützung. Erfasse die Dauer unter vergleichbaren Bedingungen. Die Dauer ist ein Protokollwert für die Übung.' },
  { id: 'walk', discipline: 'run', metric: 'time', name: 'Feste Geh- oder Laufstrecke', protocol: 'Wähle eine bekannte Strecke. Halte Start und Ziel, Untergrund und Gehen oder Laufen bei jeder Messung gleich.' },
  { id: 'bike', discipline: 'cycle', metric: 'power', name: 'Ergometertest mit fester Dauer', protocol: 'Nutze dasselbe Ergometer. Lege vorab eine Dauer sowie dieselbe Sitzposition und Vorgehensweise fest.' },
  { id: 'strength', discipline: 'strength', metric: 'reps', name: 'Saubere Wiederholungen bei fester Last', protocol: 'Gleiche Übung, Last, Bewegungstiefe und Geräteinstellung. Erfasse nur Wiederholungen nach deinem Standard.' },
  { id: 'hold', discipline: 'skill', metric: 'hold', name: 'Halteposition mit fester Unterstützung', protocol: 'Gleiche Position, Hebel und Unterstützung. Stoppe die Zeit, sobald du die festgelegte Position verlässt.' },
  { id: 'size', discipline: 'muscle', metric: 'size', name: 'Körperumfang an fester Messstelle', protocol: 'Verwende dasselbe Maßband an derselben markierten Stelle, möglichst zur gleichen Tageszeit und in gleicher Position.' },
  { id: 'street', discipline: 'street', metric: 'reps', name: 'Gültige Wiederholungen mit Zusatzlast', protocol: 'Wähle einen Ausführungsstandard. Halte Zusatzlast, Gerät und Bewegungsumfang gleich und zähle gültige Versuche.' }
];

export function planGoalContext(plan) {
  return plan ? { programId: plan.id, programName: plan.name, programObjective: plan.objective ?? '' } : {};
}

export function protocolVersions(goal) {
  return goal.protocolVersions?.length ? goal.protocolVersions : [{ version: 1, text: goal.protocol, at: null }];
}

export function amendProtocol(goal, text, at) {
  const versions = protocolVersions(goal);
  if (text === versions.at(-1).text) return null;
  return { protocol: text, protocolVersions: [...versions, { version: versions.at(-1).version + 1, text, at }] };
}

export function correctedRecords(records, record, at) {
  const previous = records.find(entry => entry.id === record.id);
  if (!previous) return [...records, record];
  const { revisions = [], ...snapshot } = previous;
  const corrected = { ...record, revisions: [...revisions, { at, snapshot }] };
  return records.map(entry => entry.id === record.id ? corrected : entry);
}

function csvCell(value) {
  const raw = value == null ? '' : String(value);
  const formula = /^[\t\r\n]/.test(raw) || /^\s*[=+\-@]/.test(raw);
  return '"' + (typeof value !== 'number' && formula ? "'" : '') + raw.replace(/"/g, '""') + '"';
}

function reportDate(timestamp) {
  const date = new Date(timestamp);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(part => String(part).padStart(2, '0')).join('-');
}

export function trainerReport(goal, points, history, catalog = []) {
  const exerciseIds = new Set(goal.programId ? [] : goal.exerciseIds ?? []);
  const versions = new Map(protocolVersions(goal).map(version => [version.version, version.text]));
  const rows = [
    ['Typ', 'Datum', 'Ziel oder Einheit', 'Messwert', 'Einheit', 'Übung oder Variante', 'Ausführung oder Bedingung', 'Protokollversion', 'Testvorgabe', 'Wiederholungen', 'Zusatzlast in kg', 'Dauer in Sekunden', 'Strecke in Metern', 'Anstrengung 1–10', 'Änderungen an der Messung', 'Seite', 'Wiederholungsreserve']
  ];
  for (const point of points) {
    const version = point.source === 'profile' ? null : point.protocolVersion ?? 1;
    rows.push([
      point.source === 'profile' ? 'Körpermessung im Profil' : 'Referenztest', reportDate(point.date), goal.name, point.value, point.unit, point.variant,
      [point.conditions, point.details?.standard, point.details?.motion, point.details?.support, point.details?.device, point.details?.route].filter(Boolean).join(' · '),
      version, versions.get(version), point.values.reps ?? point.extras?.reps, point.values.load ?? point.extras?.load,
      point.values.seconds, point.values.distance, point.effort, point.revisions?.length ?? 0, point.side, point.values.reserve ?? point.extras?.reserve
    ]);
  }
  const catalogProfiles = new Map(catalog.map(profile => [profile.id, profile]));
  for (const entry of entriesForProgram(history, goal.programId)) {
    for (const log of entry.logs) {
      const exerciseId = entry.items?.[Number(log.slot?.split(':')[0])]?.id;
      if (exerciseIds.size && !exerciseIds.has(exerciseId)) continue;
      const exercise = catalogProfiles.get(exerciseId);
      rows.push([
        'Training', reportDate(entry.finishedAt), entry.name, '', '',
        log.name ?? exercise?.name, log.analysis?.execution, '', '', log.reps, log.weight,
        log.duration, log.distance, log.effort, '', '', log.analysis?.reserve
      ]);
    }
  }
  if (goal.programId) {
    rows[0].push('Trainingsplan', 'Planziel');
    for (const row of rows.slice(1)) row.push(goal.programName, goal.programObjective);
  }
  return '\uFEFF' + rows.map(row => row.map(csvCell).join(';')).join('\r\n');
}
