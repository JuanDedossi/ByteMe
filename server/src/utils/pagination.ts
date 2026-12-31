/**
 * Single source of truth for list pagination limits.
 *
 * Every list route used to clamp its limit inline at 100 while the client
 * requested 200-9999 for pickers — items beyond the cap silently never
 * showed up. The cap now lives here, at a realistic ceiling, and the
 * client requests at most MAX_LIST_LIMIT explicitly.
 */
export const MAX_LIST_LIMIT = 1000;

export function resolveLimit(raw: unknown, fallback = 10): number {
  const parsed = typeof raw === 'string' ? parseInt(raw, 10) : Number(raw);
  const value = Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
  return Math.min(MAX_LIST_LIMIT, value);
}
