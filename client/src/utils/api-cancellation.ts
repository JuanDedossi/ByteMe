/**
 * True when the error is a cancelled/superseded request rather than a real
 * failure. Axios v1 marks cancellations with code 'ERR_CANCELED' (or a
 * CanceledError name); the DOM and fetch use AbortError.
 *
 * Superseded-search noise must be ignored silently — it is the mechanism
 * that keeps stale responses from overwriting newer results.
 */
export function isAbortError(e: unknown): boolean {
  const err = e as { code?: unknown; name?: unknown } | null;
  if (!err) return false;
  return (
    err.code === 'ERR_CANCELED' ||
    err.name === 'CanceledError' ||
    err.name === 'AbortError'
  );
}
