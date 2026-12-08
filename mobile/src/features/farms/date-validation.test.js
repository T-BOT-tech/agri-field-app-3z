import { describe, expect, it } from 'vitest';
import { isValidOptionalISODate, isValidOptionalISODatePeriod } from './date-validation';

describe('farm and production ISO date validation', () => {
  it('allows optional blank dates', () => {
    expect(isValidOptionalISODate('')).toBe(true);
    expect(isValidOptionalISODate('  ')).toBe(true);
    expect(isValidOptionalISODatePeriod('', '')).toBe(true);
  });

  it('accepts valid calendar dates and trims surrounding whitespace', () => {
    expect(isValidOptionalISODate('2026-12-08')).toBe(true);
    expect(isValidOptionalISODate(' 2024-02-29 ')).toBe(true);
  });

  it('rejects malformed and impossible calendar dates', () => {
    for (const value of ['2026/12/08', '08-12-2026', '2026-2-08', '2026-02-29', '2026-04-31', '2026-13-01', '2026-00-10', '2026-01-00']) {
      expect(isValidOptionalISODate(value), value).toBe(false);
    }
  });

  it('requires a period end not earlier than its start', () => {
    expect(isValidOptionalISODatePeriod('2026-01-01', '2026-01-01')).toBe(true);
    expect(isValidOptionalISODatePeriod('2026-01-01', '2026-12-31')).toBe(true);
    expect(isValidOptionalISODatePeriod('2026-12-31', '2026-01-01')).toBe(false);
    expect(isValidOptionalISODatePeriod('2026-02-30', '2026-03-01')).toBe(false);
  });
});
