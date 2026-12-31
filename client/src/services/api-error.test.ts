import { describe, expect, it } from 'vitest';
import {
  extractServerErrorMessage,
  normalizeApiError,
} from './api-error';

describe('extractServerErrorMessage', () => {
  it('extracts the message from the server error contract { success, error }', () => {
    expect(
      extractServerErrorMessage({
        success: false,
        error: 'Stock insuficiente de "Tortilla de papa"',
      }),
    ).toBe('Stock insuficiente de "Tortilla de papa"');
  });

  it('extracts the message even without the success field', () => {
    expect(extractServerErrorMessage({ error: 'Línea no encontrada' })).toBe(
      'Línea no encontrada',
    );
  });

  it('returns null when the error field is missing', () => {
    expect(extractServerErrorMessage({ success: false })).toBeNull();
  });

  it('returns null for an empty message', () => {
    expect(extractServerErrorMessage({ success: false, error: '' })).toBeNull();
  });

  it('returns null for a non-string error field (e.g. Zod details payloads)', () => {
    expect(extractServerErrorMessage({ error: { code: 1 } })).toBeNull();
  });

  it('returns null for null/undefined data', () => {
    expect(extractServerErrorMessage(null)).toBeNull();
    expect(extractServerErrorMessage(undefined)).toBeNull();
  });
});

describe('normalizeApiError', () => {
  it('rewrites e.message with the server message (fixes e.message readers)', () => {
    const error = {
      message: 'Request failed with status code 409',
      response: {
        status: 409,
        data: { success: false, error: 'Stock insuficiente de "X"' },
      },
    };
    normalizeApiError(error);
    expect(error.message).toBe('Stock insuficiente de "X"');
  });

  it('aliases data.message with the server message (fixes data.message readers)', () => {
    const data: { success: boolean; error: string; message?: string } = {
      success: false,
      error: 'Línea no encontrada',
    };
    const error = {
      message: 'Request failed with status code 404',
      response: { status: 404, data },
    };
    normalizeApiError(error);
    expect(data.message).toBe('Línea no encontrada');
  });

  it('does not overwrite an existing non-empty data.message', () => {
    const data = { success: false, error: 'server', message: 'custom' };
    const error = { message: 'axios', response: { status: 400, data } };
    normalizeApiError(error);
    expect(data.message).toBe('custom');
    // e.message still gets the server message
    expect(error.message).toBe('server');
  });

  it('leaves the error untouched when the server sent no message (network errors)', () => {
    const error = {
      message: 'Network Error',
      response: undefined as undefined,
    };
    normalizeApiError(error);
    expect(error.message).toBe('Network Error');
  });

  it('does not throw for errors without a response object', () => {
    expect(() => normalizeApiError({ message: 'x' })).not.toThrow();
    expect(() => normalizeApiError(null)).not.toThrow();
  });
});
