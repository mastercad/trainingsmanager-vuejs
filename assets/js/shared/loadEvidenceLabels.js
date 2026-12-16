export const loadResponses = {
  manageable: 'Gut machbar',
  difficult: 'Zu anstrengend',
  uncertain: 'Bei der Ausführung unsicher'
};

export function loadEvidenceLabel(response) {
  return {
    manageable: 'Als gut machbar gemeldet',
    difficult: 'Als zu anstrengend gemeldet',
    uncertain: 'Unsicherheit bei der Ausführung gemeldet'
  }[response] ?? 'Keine Rückmeldung zur Verträglichkeit erfasst';
}
