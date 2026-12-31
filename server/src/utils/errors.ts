/**
 * Maps any thrown error to the HTTP status and SAFE message the client
 * should receive.
 *
 * - App-level errors carry an explicit `{ status, message }` (thrown by the
 *   services) and pass through unchanged — but only for sane 4xx/5xx codes.
 * - Mongoose ValidationError → 400; CastError → 400 (the offending value is
 *   logged server-side, never sent to the client); Mongo duplicate key
 *   (code 11000) → 409.
 * - Anything unexpected → generic 500 message. The real error must be
 *   logged by the caller; its message never reaches the client.
 */
export interface ErrorResponse {
  status: number;
  message: string;
}

const GENERIC_500 = 'Error interno del servidor';

export function mapErrorToResponse(err: unknown): ErrorResponse {
  const e = err as {
    status?: unknown;
    message?: unknown;
    name?: unknown;
    code?: unknown;
  } | null;

  if (
    e &&
    typeof e.status === 'number' &&
    Number.isInteger(e.status) &&
    e.status >= 400 &&
    e.status < 600
  ) {
    const message =
      typeof e.message === 'string' && e.message.length > 0
        ? e.message
        : GENERIC_500;
    return { status: e.status, message };
  }

  if (e?.name === 'ValidationError') {
    return { status: 400, message: 'Datos inválidos' };
  }

  if (e?.name === 'CastError') {
    return { status: 400, message: 'Id o valor inválido' };
  }

  if (e?.code === 11000) {
    return { status: 409, message: 'Ya existe un registro con ese valor único' };
  }

  return { status: 500, message: GENERIC_500 };
}
