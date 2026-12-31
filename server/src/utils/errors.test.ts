import { describe, expect, it } from 'vitest';
import { mapErrorToResponse } from './errors';

describe('mapErrorToResponse', () => {
  it('passes through app errors that carry an explicit status', () => {
    expect(
      mapErrorToResponse({ status: 409, message: 'Stock insuficiente de "X"' }),
    ).toEqual({ status: 409, message: 'Stock insuficiente de "X"' });
    expect(mapErrorToResponse({ status: 404, message: 'Línea no encontrada' }))
      .toEqual({ status: 404, message: 'Línea no encontrada' });
  });

  it('maps mongoose ValidationError to 400', () => {
    expect(mapErrorToResponse({ name: 'ValidationError' })).toEqual({
      status: 400,
      message: 'Datos inválidos',
    });
  });

  it('maps CastError to 400 WITHOUT leaking the offending value', () => {
    const res = mapErrorToResponse({
      name: 'CastError',
      message:
        'Cast to ObjectId failed for value "abc" (type string) at path "_id"',
    });
    expect(res).toEqual({ status: 400, message: 'Id o valor inválido' });
    expect(res.message).not.toContain('abc');
  });

  it('maps mongo duplicate key (11000) to 409', () => {
    expect(mapErrorToResponse({ code: 11000 })).toEqual({
      status: 409,
      message: 'Ya existe un registro con ese valor único',
    });
  });

  it('hides unexpected error messages behind the generic 500', () => {
    // Regression: the old handler returned err.message verbatim on 500,
    // leaking internals.
    expect(mapErrorToResponse(new Error('boom at internal stack frame')))
      .toEqual({ status: 500, message: 'Error interno del servidor' });
  });

  it('handles null/undefined errors without throwing', () => {
    expect(mapErrorToResponse(null)).toEqual({
      status: 500,
      message: 'Error interno del servidor',
    });
    expect(mapErrorToResponse(undefined)).toEqual({
      status: 500,
      message: 'Error interno del servidor',
    });
  });

  it('rejects out-of-range statuses instead of passing them through', () => {
    expect(mapErrorToResponse({ status: 999, message: 'x' })).toEqual({
      status: 500,
      message: 'Error interno del servidor',
    });
    expect(mapErrorToResponse({ status: 200, message: 'x' })).toEqual({
      status: 500,
      message: 'Error interno del servidor',
    });
  });
});
