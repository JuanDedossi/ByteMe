/**
 * Server error contract: every error response in this app has the shape
 * { success: false, error: string } — see the central error handler
 * (server/src/app.ts), the validate middleware, and the auth
 * middleware/routes. Success responses may carry `message`, but error
 * responses never do; the message always lives in `error`.
 */

export function extractServerErrorMessage(data: unknown): string | null {
  if (typeof data !== 'object' || data === null) return null;
  const errorField = (data as { error?: unknown }).error;
  if (typeof errorField !== 'string' || errorField.length === 0) return null;
  return errorField;
}

/**
 * Normalize a rejected axios error IN PLACE so every existing consumer
 * pattern shows the server's real message ("Stock insuficiente de X")
 * instead of axios's generic text:
 *
 *  - readers of `e.message` get the server message (instead of
 *    "Request failed with status code 409");
 *  - readers of `e.response.data.message` get an alias of the server
 *    message, because several components read that field even though
 *    error responses never carry it.
 *
 * Everything is left untouched when the server did not send a message
 * (network errors, unexpected payloads), so axios's own message survives.
 */
export function normalizeApiError(error: unknown): void {
  if (typeof error !== 'object' || error === null) return;

  const response = (error as { response?: { data?: unknown } }).response;
  const data = response?.data;
  const serverMessage = extractServerErrorMessage(data);
  if (serverMessage === null) return;

  (error as { message?: unknown }).message = serverMessage;

  if (typeof data === 'object' && data !== null) {
    const existing = (data as { message?: unknown }).message;
    if (typeof existing !== 'string' || existing.length === 0) {
      (data as { message?: unknown }).message = serverMessage;
    }
  }
}
