import { loadEvidenceLabel } from '../../shared/loadEvidenceLabels';

it('distinguishes what the athlete reported from unknown tolerance', () => {
  expect(loadEvidenceLabel('manageable')).toBe('Als gut machbar gemeldet');
  expect(loadEvidenceLabel('difficult')).toBe('Als zu anstrengend gemeldet');
  expect(loadEvidenceLabel('uncertain')).toBe('Unsicherheit bei der Ausführung gemeldet');
  expect(loadEvidenceLabel(null)).toBe('Keine Rückmeldung zur Verträglichkeit erfasst');
});
