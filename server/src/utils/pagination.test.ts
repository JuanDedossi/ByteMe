import { describe, expect, it } from 'vitest';
import { MAX_LIST_LIMIT, resolveLimit } from './pagination';

describe('resolveLimit', () => {
  it('passes through sane values', () => {
    expect(resolveLimit('50')).toBe(50);
    expect(resolveLimit(25)).toBe(25);
  });

  it('falls back to the default for missing/invalid/zero/negative input', () => {
    expect(resolveLimit(undefined)).toBe(10);
    expect(resolveLimit('abc')).toBe(10);
    expect(resolveLimit('0')).toBe(10);
    // the old inline Math.min(100, ...) code let negatives through
    expect(resolveLimit('-5')).toBe(10);
  });

  it('honors a custom fallback (the sales list defaults to 20)', () => {
    expect(resolveLimit(undefined, 20)).toBe(20);
    expect(resolveLimit('bad', 20)).toBe(20);
  });

  it('caps at MAX_LIST_LIMIT — regression for the silent truncation', () => {
    // The old Math.min(100, ...) cap made client requests for 200-9999
    // silently return at most 100 items, so pickers missed entries without
    // any warning. The cap now lives here at a realistic ceiling and the
    // client asks for at most MAX_LIST_LIMIT explicitly.
    expect(MAX_LIST_LIMIT).toBe(1000);
    expect(resolveLimit('9999')).toBe(1000);
    expect(resolveLimit('1500')).toBe(1000);
    expect(resolveLimit('1000')).toBe(1000);
    expect(resolveLimit('999')).toBe(999);
  });
});
