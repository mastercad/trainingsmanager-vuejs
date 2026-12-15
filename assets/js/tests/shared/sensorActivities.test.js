/* eslint-env jest */
import { webcrypto } from 'node:crypto';
import { TextDecoder, TextEncoder } from 'node:util';
import { FitBaseType, FitEncoder } from 'fit-file-parser/encoder';
import { activityIsDuplicate, parseTcx, readSensorActivity, readSensorActivities, sensorActivitiesCsv,
  sensorSectionResult, sensorZoneTimes, sensorZoneWeeks } from '../../shared/sensorActivities';

const tcx = `<?xml version="1.0"?>
<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">
<Activities><Activity Sport="Biking"><Lap StartTime="2026-03-01T10:00:00Z"><Intensity>Resting</Intensity><Track>
<Trackpoint><Time>2026-03-01T10:00:00Z</Time><DistanceMeters>0</DistanceMeters><HeartRateBpm><Value>120</Value></HeartRateBpm><Position><LatitudeDegrees>23.1</LatitudeDegrees><LongitudeDegrees>43.2</LongitudeDegrees></Position><Extensions><TPX xmlns="http://www.garmin.com/xmlschemas/ActivityExtension/v2"><Watts>150</Watts></TPX></Extensions></Trackpoint>
<Trackpoint><Time>2026-03-01T10:00:05Z</Time><DistanceMeters>20</DistanceMeters></Trackpoint>
<Trackpoint><Time>2026-03-01T10:00:10Z</Time><DistanceMeters>40</DistanceMeters></Trackpoint>
</Track></Lap></Activity></Activities></TrainingCenterDatabase>`;

const start = Date.parse('2026-03-01T10:00:00Z');

function asFile(name, bytes) {
  return { name, size: bytes.byteLength, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) };
}

beforeAll(() => {
  Object.defineProperty(window.crypto, 'subtle', { configurable: true, value: webcrypto.subtle });
  window.TextDecoder = TextDecoder;
});

it('imports namespaced TCX speed, pulse and power with no location data', async () => {
  const activity = await readSensorActivity(asFile('einheit.tcx', new TextEncoder().encode(tcx)));
  expect(activity.id).toMatch(/^[a-f0-9]{64}$/);
  expect(activity.samples).toEqual([[start, 120, 150, 14.4], [start + 5000, null, null, 14.4], [start + 10000, null, null, null]]);
  expect(activity.segments).toEqual([{ start, end: start + 10000, kind: 'recovery', metric: null, min: null, max: null }]);
  expect(JSON.stringify(activity)).not.toContain('43.2');
  expect(activityIsDuplicate({ ...activity, name: 'kopie.tcx' }, [activity])).toBe(true);
});

it('decodes an integrity-checked FIT with power and heart rate', async () => {
  const encoder = new FitEncoder();
  for (const [seconds, power] of [[0, 150], [1, 180], [2, 210]]) {
    encoder.writeMessage(20, [
      { number: 253, size: 4, baseType: FitBaseType.Uint32, value: FitEncoder.toFitTimestamp(new Date(start + seconds * 1000)) },
      { number: 3, size: 1, baseType: FitBaseType.Uint8, value: 120 },
      { number: 7, size: 2, baseType: FitBaseType.Uint16, value: power }
    ]);
  }
  for (const [milliseconds, eventType] of [[500, 1], [1500, 0]]) {
    const eventTimestamp = FitEncoder.toFitTimestamp(new Date(start + milliseconds));
    encoder.writeMessage(21, [
      { number: 253, size: 4, baseType: FitBaseType.Uint32, value: Math.floor(eventTimestamp) },
      { number: 0, size: 1, baseType: FitBaseType.Enum, value: 0 },
      { number: 1, size: 1, baseType: FitBaseType.Enum, value: eventType }
    ]);
  }
  const bytes = encoder.close();
  const activity = await readSensorActivity(asFile('training.fit', bytes));
  expect(activity.samples.map(sample => sample.slice(1))).toEqual([[120, 150, null], [120, 180, null], [120, 210, null]]);
  expect(activity.pauses).toEqual([[start, start + 1000]]);
  await expect(readSensorActivity(asFile('defekt.fit', bytes.slice(0, -2)))).rejects.toThrow();
});

it('uses sample intervals, skips explicit pauses and exposes measurement gaps', () => {
  const activity = {
    samples: [[start, null, 100, null], [start + 10000, null, 200, null],
      [start + 16000, null, 250, null], [start + 35000, null, 200, null]],
    pauses: [[start + 12000, start + 14000]]
  };
  expect(sensorZoneTimes(activity, 'power', [120, 180, 220, 260])).toEqual({ bins: [10, 0, 2, 0, 0], missing: 21 });
  expect(sensorSectionResult(activity, { start: start + 5000, end: start + 21000, metric: 'power', min: 190, max: 210 }))
    .toMatchObject({ duration: 14, target: true, known: 7, missing: 7, within: 2 });
});

it('rejects unsafe or invalid XML and makes spreadsheet exports safe', () => {
  expect(() => parseTcx('<!DOCTYPE foo><foo />')).toThrow();
  expect(() => parseTcx('<invalid>')).toThrow();
  const csv = sensorActivitiesCsv([{ name: ' =1+1', source: 'fit', samples: [[start, 120, 150, null]], segments: [] }]);
  expect(csv).toContain('"\' =1+1"');
  expect(csv).toContain('2026-03-01T10:00:00.000Z",,120,150');
});

it('splits time at local calendar boundaries when recordings cross a week', () => {
  const sunday = new Date(2026, 2, 1, 23, 59, 55).getTime();
  const activity = {
    samples: [[sunday, null, 200, null], [sunday + 10000, null, 200, null]]
  };
  const now = new Date(2026, 2, 3).getTime();
  expect(sensorZoneWeeks([activity], now, 'power', [120, 180, 220, 260]).map(week => week.bins[2])).toEqual([5, 5]);
});

it('imports separate activities from the same TCX and keeps more than 20,000 points', async () => {
  const part = tcx.match(/<Activity Sport=[\s\S]+?<\/Activity>/)[0];
  const second = part.replaceAll('2026-03-01', '2026-03-02');
  const multi = tcx.replace('</Activities>', second + '</Activities>');
  const multiResult = await readSensorActivities(asFile('mehrere.tcx', new TextEncoder().encode(multi)));
  expect(multiResult.activities.map(activity => activity.samples[0][0])).toEqual([start, start + 86400000]);
  expect(new Set(multiResult.activities.map(activity => activity.id)).size).toBe(2);

  const points = Array.from({ length: 20500 }, (_, index) =>
    '<Trackpoint><Time>' + new Date(start + index * 1000).toISOString()
    + '</Time><HeartRateBpm><Value>120</Value></HeartRateBpm></Trackpoint>').join('');
  const long = tcx.replace(/<Track>[\s\S]+?<\/Track>/, '<Track>' + points + '</Track>');
  const longResult = await readSensorActivities(asFile('lang.tcx', new TextEncoder().encode(long)));
  expect(longResult.activities[0].samples).toHaveLength(20500);
  expect(sensorZoneTimes(longResult.activities[0], 'heartRate', [120]).bins).toEqual([0, 20499]);
}, 30000);

it('retains the independent records of each session in a chained FIT file', async () => {
  function encode(offset) {
    const encoder = new FitEncoder();
    for (let second = 0; second < 3; second++) {
      encoder.writeMessage(20, [
        { number: 253, size: 4, baseType: FitBaseType.Uint32,
          value: FitEncoder.toFitTimestamp(new Date(start + offset + second * 1000)) },
        { number: 7, size: 2, baseType: FitBaseType.Uint16, value: 150 + second }
      ]);
    }
    return encoder.close();
  }
  const bytes = Uint8Array.from([...encode(0), ...encode(3600000)]);
  const result = await readSensorActivities(asFile('mehrere.fit', bytes));
  expect(result.activities.map(activity => activity.samples[0][0])).toEqual([start, start + 3600000]);
  expect(result.activities.every(activity => activity.samples.length === 3)).toBe(true);
});
