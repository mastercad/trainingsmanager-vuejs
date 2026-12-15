import { amendProtocol, correctedRecords, protocolVersions, trainerReport } from '../../shared/referenceWorkflow';

const date = Date.UTC(2026, 11, 1, 12);
const goal = { name: '=2+2', protocol: 'Feste Ausführung', exerciseIds: ['catalog-4'] };
const record = {
  id: 'test', date, values: { reps: 8, load: 20 }, protocolVersion: 1, details: { device: 'Bank A' },
  healthStatus: 'symptoms', sleep: 5, observation: 'privater Text', value: 20, unit: 'kg'
};

it('preserves the original protocol and appends a numbered version', () => {
  const update = amendProtocol(goal, 'Neue Ausführung', date);
  expect(protocolVersions({ ...goal, ...update })).toEqual([
    { version: 1, text: 'Feste Ausführung', at: null },
    { version: 2, text: 'Neue Ausführung', at: date }
  ]);
  expect(amendProtocol(goal, goal.protocol, date)).toBeNull();
});

it('corrects the existing measurement and retains its previous snapshot', () => {
  const [corrected] = correctedRecords([record], { ...record, values: { reps: 7, load: 20 } }, date);
  expect(corrected.id).toBe(record.id);
  expect(corrected.values.reps).toBe(7);
  expect(corrected.revisions).toEqual([{ at: date, snapshot: record }]);
});

it('exports protocol and evidence without private recovery data or spreadsheet formulas', () => {
  const history = [{
    finishedAt: date, name: 'Training', items: [{ id: 'catalog-4' }, { id: 'catalog-5' }],
    logs: [{ slot: '0:1', name: 'Included', reps: 5 }, { slot: '1:1', name: 'Excluded' }]
  }];
  const csv = trainerReport(goal, [record], history);
  expect(csv).toContain("'=2+2");
  expect(csv).toContain('Feste Ausführung');
  expect(csv).toContain('Bank A');
  expect(csv).toContain('Included');
  for (const hidden of ['symptoms', 'privater Text', 'Excluded', 'Schlaf']) expect(csv).not.toContain(hidden);
});
