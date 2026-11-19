import { parseUtcDate } from './utc-date.pipe';

describe('parseUtcDate', () => {
  it('parses explicit UTC timestamps', () => {
    expect(parseUtcDate('2026-11-19T10:35:02Z')!.toISOString()).toBe('2026-11-19T10:35:02.000Z');
  });

  it('treats timestamps without a timezone suffix as UTC', () => {
    expect(parseUtcDate('2026-11-19T10:35:02')!.toISOString()).toBe('2026-11-19T10:35:02.000Z');
    expect(parseUtcDate('2026-11-19T10:35:02.1234567')!.getUTCHours()).toBe(10);
  });

  it('respects explicit offsets', () => {
    expect(parseUtcDate('2026-11-19T12:35:02+02:00')!.toISOString()).toBe('2026-11-19T10:35:02.000Z');
  });

  it('returns null for empty or invalid input', () => {
    expect(parseUtcDate(null)).toBeNull();
    expect(parseUtcDate('')).toBeNull();
    expect(parseUtcDate('not-a-date')).toBeNull();
  });
});
