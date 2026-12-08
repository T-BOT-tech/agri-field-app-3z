/**
 * Optional ISO calendar date validation for farm and production records.
 * Empty values are allowed; non-empty values must be real YYYY-MM-DD dates.
 */
export function isValidOptionalISODate(value) {
  const normalized = String(value ?? '').trim();
  if (!normalized) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return false;
  const [year, month, day] = normalized.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
}

export function isValidOptionalISODatePeriod(start, end) {
  const normalizedStart = String(start ?? '').trim();
  const normalizedEnd = String(end ?? '').trim();
  return isValidOptionalISODate(normalizedStart) &&
    isValidOptionalISODate(normalizedEnd) &&
    (!normalizedStart || !normalizedEnd || normalizedEnd >= normalizedStart);
}
