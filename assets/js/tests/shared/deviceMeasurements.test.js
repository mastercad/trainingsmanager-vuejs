import { configurableDeviceSettings, deviceMeasurementLabels } from '../../shared/deviceMeasurements';
import base from '../../../../src/DataFixtures/training-catalogue.json';
import additions from '../../../../src/DataFixtures/training-exercise-additions.json';
import definitions from '../../../../src/DataFixtures/training-device-measurements.json';
import links from '../../../../src/DataFixtures/training-device-measurement-links.json';

it('defines structured values for every fixture device option and for every linked device', () => {
  const canonical = new Map([...base.devices, ...additions.devices]
    .map(device => [device.seo_link, device.replacement_device ?? device.seo_link]));
  const known = new Set(base.device_x_device_option.map(entry => canonical.get(entry.device)));
  Object.keys(links).forEach(device => known.add(device));
  const used = new Set([...base.exercise_x_device, ...additions.exercise_x_device]
    .map(entry => canonical.get(entry.device)));
  expect([...used].filter(device => !known.has(device))).toEqual([]);
  const options = new Set([...base.device_x_device_option.map(entry => entry.device_option), ...Object.values(links).flat()]);
  expect([...options].filter(name => !definitions[name])).toEqual([]);
});

it('does not turn a catalogue hint into a measurement, and retains explicit zero and coded choices', () => {
  const exercise = { deviceSettings: [
    { id: '18:22', device: 'Laufband', name: 'Steigung (%)', value: 'modellabhängig', measurement: { min: -100, max: 100, unit: '%' } },
    { id: '32:7', device: 'Latmaschine', name: 'Griff', measurement: { choices: { neutral: 'Neutralgriff' } } },
    { id: '32:9', device: 'Latmaschine', name: 'Hinweis', value: 'Gerät prüfen' },
  ] };
  expect(configurableDeviceSettings(exercise).map(field => field.id)).toEqual(['18:22', '32:7']);
  expect(deviceMeasurementLabels(exercise, { '18:22': 0, '32:7': 'neutral' })).toEqual([
    'Laufband · Steigung (%) 0', 'Latmaschine · Griff Neutralgriff'
  ]);
});
