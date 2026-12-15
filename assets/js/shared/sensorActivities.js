import { trainingWeeks } from './trainingProgress';

export const sensorMetrics = {
  heartRate: { label: 'Herzfrequenz', unit: 'bpm', index: 1, max: 300 },
  power: { label: 'Leistung', unit: 'W', index: 2, max: 3000 },
  speed: { label: 'Tempo', unit: 'km/h', index: 3, max: 300 }
};

const maxSampleGap = 10000;
const maxFileSize = 16 * 1024 * 1024;


function numeric(value) {
  if (value == null || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function measurement(value, metric) {
  const number = numeric(value);
  const minimum = metric === 'heartRate' ? 1 : 0;
  return number != null && number >= minimum && number <= sensorMetrics[metric].max
    ? Math.round(number * 100) / 100 : null;
}

function normalizedRows(records) {
  const rows = new Map();
  for (const record of records) {
    const time = new Date(record.time).getTime();
    if (!Number.isSafeInteger(time) || time <= 0) continue;
    const values = [measurement(record.heartRate, 'heartRate'), measurement(record.power, 'power'), measurement(record.speed, 'speed')];
    const previous = rows.get(time);
    rows.set(time, [time, ...values.map((value, index) => value ?? previous?.[index + 1] ?? null)]);
  }
  const samples = [...rows.values()].sort((a, b) => a[0] - b[0]);
  if (samples.length < 2 || !samples.some(row => row.slice(1).some(value => value != null))) {
    throw new Error('Die Datei enthält keine auswertbare Zeitreihe mit Puls, Leistung oder Tempo.');
  }
  return samples;
}

function normalizedSpans(spans, start, end) {
  const result = [];
  let previousEnd = start;
  for (const span of spans.sort((a, b) => a.start - b.start)) {
    const from = Math.max(start, span.start, previousEnd);
    const to = Math.min(end, span.end);
    if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || to <= from) continue;
    result.push({ ...span, start: from, end: to });
    previousEnd = to;
  }
  return result;
}

function segment(start, end, kind = 'unspecified') {
  return { start, end, kind, metric: null, min: null, max: null };
}

function child(node, name) {
  return Array.from(node.children).find(element => element.localName === name);
}

function value(node, name) {
  return child(node, name)?.textContent?.trim() ?? '';
}

function extensions(point, field) {
  const extension = child(point, 'Extensions');
  return extension?.getElementsByTagNameNS('*', field)[0]?.textContent?.trim() ?? '';
}

function tcxActivity(activity) {
  const records = [];
  const spans = [];
  for (const lap of activity.getElementsByTagNameNS('*', 'Lap')) {
    let last = null;
    let lastDistance = null;
    let lastTime = null;
    for (const track of Array.from(lap.children).filter(element => element.localName === 'Track')) {
      lastDistance = lastTime = null;
      let previous = null;
      for (let point = track.firstElementChild; point; point = point.nextElementSibling) {
        if (point.localName !== 'Trackpoint') continue;
        const time = Date.parse(value(point, 'Time'));
        const distance = numeric(value(point, 'DistanceMeters'));
        const measuredSpeed = numeric(extensions(point, 'Speed'));
        const elapsed = lastTime == null ? null : time - lastTime;
        const serviceSpeed = elapsed > 0 && elapsed <= maxSampleGap && distance != null && lastDistance != null && distance >= lastDistance
          ? (distance - lastDistance) * 3600 / elapsed : null;
        if (previous?.speed == null && serviceSpeed != null) previous.speed = serviceSpeed;
        previous = {
          time, heartRate: child(point, 'HeartRateBpm') ? value(child(point, 'HeartRateBpm'), 'Value') : null,
          power: extensions(point, 'Watts'), speed: measuredSpeed == null ? null : measuredSpeed * 3.6
        };
        records.push(previous);
        if (Number.isFinite(time)) last = time;
        lastTime = time;
        lastDistance = distance;
      }
    }
    const start = Date.parse(lap.getAttribute('StartTime') ?? '');
    const kind = value(lap, 'Intensity') === 'Resting' ? 'recovery' : 'unspecified';
    if (Number.isFinite(start) && last != null) spans.push(segment(start, last, kind));
  }
  return { records, spans, pauses: [] };
}

export function parseTcxActivities(xml) {
  if (/<!DOCTYPE/i.test(xml)) throw new Error('TCX-Dateien mit Dokumenttyp-Deklaration werden nicht unterstützt.');
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  if (document.documentElement?.localName !== 'TrainingCenterDatabase' || document.getElementsByTagName('parsererror').length) {
    throw new Error('Ungültige TCX-Datei.');
  }
  return Array.from(document.getElementsByTagNameNS('*', 'Activity'), tcxActivity);
}

export function parseTcx(xml) {
  const activities = parseTcxActivities(xml);
  if (!activities.length) throw new Error('Die TCX-Datei enthält keine Aktivität.');
  return activities[0];
}

function fitPauses(events, end) {
  const pauses = [];
  let pausedAt = null;
  for (const event of events) {
    if (event.event !== 'timer') continue;
    const time = new Date(event.timestamp).getTime();
    if (!Number.isFinite(time)) continue;
    if (event.event_type === 'start' && pausedAt != null) {
      pauses.push({ start: pausedAt, end: time });
      pausedAt = null;
    } else if (['stop', 'stop_all', 'stop_disable', 'stop_disable_all'].includes(event.event_type) && pausedAt == null) {
      pausedAt = time;
    }
  }
  if (pausedAt != null) pauses.push({ start: pausedAt, end });
  return pauses;
}

function fitActivities(result) {
  const records = (result.records ?? []).map(row => ({
    time: new Date(row.timestamp).getTime(), heartRate: row.heart_rate, power: row.power,
    speed: row.enhanced_speed ?? row.speed
  }));
  const spans = (result.laps ?? []).map(lap => segment(new Date(lap.start_time).getTime(), new Date(lap.timestamp).getTime(),
    ['rest', 'recovery'].includes(lap.intensity) ? 'recovery' : 'unspecified'));
  const sessions = (result.sessions ?? []).map(session => ({
    start: new Date(session.start_time).getTime(), end: new Date(session.timestamp).getTime()
  })).sort((a, b) => a.start - b.start);
  if (sessions.length <= 1) {
    return [{ records, spans, pauses: fitPauses(result.events ?? [], records.at(-1)?.time) }];
  }
  if (sessions.some((session, index) => !Number.isFinite(session.start) || !Number.isFinite(session.end)
    || session.end <= session.start || (index > 0 && session.start < sessions[index - 1].end))) {
    throw new Error('Mindestens eine FIT-Sitzung besitzt keine eindeutig abgrenzbaren Zeiten.');
  }
  const pauses = fitPauses(result.events ?? [], sessions.at(-1).end);
  return sessions.map(({ start, end }, index) => ({
    records: records.filter(record => record.time >= start && (index + 1 < sessions.length && sessions[index + 1].start === end
      ? record.time < end : record.time <= end)),
    spans: spans.filter(span => span.start < end && span.end > start),
    pauses
  }));
}

async function parseFit(buffer) {
  const { default: FitParser } = await import('fit-file-parser');
  const parser = new FitParser({ force: false, strict: true, mode: 'list', speedUnit: 'km/h' });
  return (await parser.parseFilesAsync(buffer)).flatMap(fitActivities);
}

async function digestId(buffer) {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function readSensorActivities(file) {
  const source = file.name.split('.').at(-1).toLowerCase();
  if (!['fit', 'tcx'].includes(source)) throw new Error('Wähle eine FIT- oder TCX-Datei.');
  if (file.size > maxFileSize) throw new Error('Die Ausgangsdatei ist größer als 16 MiB.');
  const buffer = await file.arrayBuffer();
  const parsed = source === 'tcx' ? parseTcxActivities(new TextDecoder().decode(buffer)) : await parseFit(buffer);
  if (!parsed.length) throw new Error('Die Datei enthält keine Aktivität.');
  const digest = await digestId(buffer);
  const activities = [];
  const skipped = [];
  for (const [index, data] of parsed.entries()) {
    let samples;
    try {
      samples = normalizedRows(data.records);
    } catch (error) {
      skipped.push({ position: index + 1, message: error.message });
      continue;
    }
    const start = samples[0][0];
    const end = samples.at(-1)[0];
    const suffix = parsed.length > 1 ? ' · ' + (index + 1) : '';
    activities.push({
      id: suffix ? await digestId(new TextEncoder().encode(digest + ':' + index)) : digest,
      source, name: file.name.slice(0, 120 - suffix.length) + suffix, samples,
      segments: normalizedSpans(data.spans, start, end),
      pauses: normalizedSpans(data.pauses, start, end).map(span => [span.start, span.end])
    });
  }
  if (!activities.length) throw new Error('Keine Aktivität enthält eine auswertbare Zeitreihe mit Puls, Leistung oder Tempo.');
  return { activities, skipped };
}

export async function readSensorActivity(file) {
  return (await readSensorActivities(file)).activities[0];
}

function overlappingPauses(activity, from, to) {
  const ranges = activity.pauses ?? [];
  let low = 0;
  let high = ranges.length;
  while (low < high) {
    const index = (low + high) >>> 1;
    if (ranges[index][1] <= from) low = index + 1;
    else high = index;
  }
  const matches = [];
  for (let index = low; index < ranges.length && ranges[index][0] < to; index++) matches.push(ranges[index]);
  return matches;
}

function activeSeconds(activity, from, to) {
  if (to <= from) return 0;
  const paused = overlappingPauses(activity, from, to).reduce((total, [start, end]) =>
    total + Math.max(0, Math.min(to, end) - Math.max(from, start)), 0);
  return (to - from - paused) / 1000;
}

function measureIntervals(activity, metric, boundary, collect) {
  const index = sensorMetrics[metric].index;
  const samples = activity.samples;
  let low = 0;
  let high = samples.length;
  while (low < high) {
    const index = (low + high) >>> 1;
    if (samples[index][0] <= boundary.start) low = index + 1;
    else high = index;
  }
  for (let i = Math.max(0, low - 1); i < samples.length - 1; i++) {
    const sample = samples[i];
    const next = samples[i + 1];
    if (sample[0] >= boundary.end) break;
    const from = Math.max(sample[0], boundary.start);
    const to = Math.min(next[0], boundary.end);
    if (to <= from) continue;
    const active = activeSeconds(activity, from, to);
    if (!active) continue;
    const firstPause = overlappingPauses(activity, sample[0], to)[0];
    const knownEnd = Math.min(to, firstPause?.[0] ?? to);
    const known = next[0] - sample[0] <= maxSampleGap && Number.isFinite(sample[index])
      ? Math.max(0, knownEnd - from) / 1000 : 0;
    if (known) collect(sample[index], known);
    if (active > known) collect(null, active - known);
  }
}

export function sensorZoneTimes(activity, metric, limits, boundary = { start: -Infinity, end: Infinity }) {
  const bins = Array.from({ length: limits.length + 1 }, () => 0);
  let missing = 0;
  measureIntervals(activity, metric, boundary, (value, seconds) => {
    if (!Number.isFinite(value)) missing += seconds;
    else {
      const index = limits.findIndex(limit => value < limit);
      bins[index < 0 ? limits.length : index] += seconds;
    }
  });
  return { bins, missing };
}

export function sensorZoneWeeks(activities, now, metric, limits) {
  const starts = trainingWeeks([], now, 8).map(week => week.start);
  return starts.flatMap((start, index) => {
    const boundary = { start, end: starts[index + 1] ?? now + 1 };
    const bins = Array.from({ length: limits.length + 1 }, () => 0);
    let missing = 0;
    for (const activity of activities) {
      if (activity.samples.at(-1)[0] <= boundary.start || activity.samples[0][0] >= boundary.end) continue;
      const result = sensorZoneTimes(activity, metric, limits, boundary);
      result.bins.forEach((value, zone) => { bins[zone] += value; });
      missing += result.missing;
    }
    return bins.some(Boolean) || missing > 0 ? [{ start, bins, missing }] : [];
  });
}

export function sensorSectionResult(activity, section) {
  let known = 0;
  let missing = 0;
  let within = 0;
  let sum = 0;
  const target = section.metric != null && Number.isFinite(section.min) && Number.isFinite(section.max);
  if (!target) return { duration: activeSeconds(activity, section.start, section.end), target: false };
  measureIntervals(activity, section.metric, section, (value, seconds) => {
    if (!Number.isFinite(value)) missing += seconds;
    else {
      known += seconds;
      sum += value * seconds;
      if (value >= section.min && value <= section.max) within += seconds;
    }
  });
  return { duration: activeSeconds(activity, section.start, section.end), target: true, known, missing, within, mean: known ? sum / known : null };
}

export function activityIsDuplicate(activity, entries) {
  return entries.some(entry => entry.id === activity.id || (
    entry.samples[0][0] === activity.samples[0][0] && entry.samples.at(-1)[0] === activity.samples.at(-1)[0]
    && entry.samples.length === activity.samples.length
    && entry.samples.every((row, index) => row.every((value, field) => value === activity.samples[index][field]))
  ));
}

function csvCell(value) {
  if (value == null) return '';
  if (typeof value !== 'string') return String(value);
  const escaped = /^[\s]*[=+@-]/.test(value) || /^[\t\r\n]/.test(value) ? "'" + value : value;
  return '"' + escaped.replace(/"/g, '""') + '"';
}

export function sensorActivitiesCsv(activities) {
  const headers = ['Datentyp', 'Aktivität', 'Quelle', 'Beginn UTC', 'Ende UTC', 'Puls (bpm)', 'Leistung (W)', 'Tempo (km/h)',
    'Abschnitt', 'Zielmessgröße', 'Zieluntergrenze', 'Zielobergrenze', 'Messzeit (s)', 'Im Zielbereich (s)', 'Datenlücke (s)'];
  const rows = activities.flatMap(activity => {
    const prefix = [activity.name, activity.source.toUpperCase()];
    return [
      ...activity.samples.map(([time, heartRate, power, speed]) =>
        ['Messwert', ...prefix, new Date(time).toISOString(), null, heartRate, power, speed]),
      ...activity.segments.map(section => {
        const result = sensorSectionResult(activity, section);
        return ['Abschnitt', ...prefix, new Date(section.start).toISOString(), new Date(section.end).toISOString(), null, null, null,
          section.kind, section.metric, section.min, section.max, result.known, result.within, result.missing];
      })
    ];
  });
  return [headers, ...rows].map(row => headers.map((_, index) => csvCell(row[index])).join(',')).join('\r\n') + '\r\n';
}

export function newSensorSection(start, end) {
  return segment(start, end);
}
