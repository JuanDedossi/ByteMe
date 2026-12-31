import { describe, expect, it } from 'vitest';
import { isAbortError } from './api-cancellation';

describe('isAbortError', () => {
  it('detects axios cancellation by code', () => {
    expect(isAbortError({ code: 'ERR_CANCELED' })).toBe(true);
  });

  it('detects axios CanceledError by name', () => {
    expect(isAbortError({ name: 'CanceledError' })).toBe(true);
  });

  it('detects native AbortError by name', () => {
    expect(isAbortError({ name: 'AbortError' })).toBe(true);
  });

  it('does not match regular request errors', () => {
    expect(isAbortError({ code: 'ERR_BAD_REQUEST' })).toBe(false);
    expect(isAbortError(new Error('Request failed with status code 409'))).toBe(
      false,
    );
  });

  it('handles null/undefined without throwing', () => {
    expect(isAbortError(null)).toBe(false);
    expect(isAbortError(undefined)).toBe(false);
  });
});
