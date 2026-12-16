export function configurableDeviceSettings(exercise) {
  return (exercise?.deviceSettings ?? []).filter(option => option.id && option.measurement);
}

export function deviceMeasurementLabels(exercise, values) {
  const fields = new Map(configurableDeviceSettings(exercise).map(field => [field.id, field]));
  return Object.entries(values ?? {}).flatMap(([id, value]) => {
    const field = fields.get(id);
    if (!field) return [];
    const measurement = field.measurement;
    return [field.device + ' · ' + field.name + ' ' + (measurement.choices?.[value] ??
      value.toLocaleString('de-DE') + (measurement.unit && !field.name.includes('(') ? ' ' + measurement.unit : ''))];
  });
}
