// Only business dates use this clock. Durations and audit logs stay on real time.
export function businessNow(): Date {
  const value = process.env.EXPERIMENT_REFERENCE_TIME;
  if (!value) return new Date();
  const date = new Date(value);
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().replace('.000Z', 'Z') !== value
  ) {
    throw new Error(
      'EXPERIMENT_REFERENCE_TIME must be a UTC timestamp such as 2026-12-26T12:00:00Z',
    );
  }
  return date;
}
