/**
 * Rules for the sale-line quantity autosave input (SaleHistoryCard).
 *
 * - '' is the intermediate state while typing (especially on mobile) —
 *   never a save.
 * - Non-numeric input is ignored.
 * - Valid values clamp to (0, currentQty]: decrease-only, fractional
 *   values allowed (e.g. 0.5 for half-units).
 * - 0 NEVER saves: the server routes a quantity of 0 to line deletion
 *   (removeLineFromSale), and deletion is explicit via the trash icon —
 *   which asks for confirmation.
 */
export type LineQtyInputResult =
  | { action: 'ignore' }
  | { action: 'save'; qty: number };

export function resolveLineQtyInput(
  raw: string,
  currentQty: number,
): LineQtyInputResult {
  if (raw === '') return { action: 'ignore' };

  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return { action: 'ignore' };

  // Decrease-only: the UI can never propose an increase. The server
  // enforces the same rule as defense in depth.
  const clamped = Math.max(0, Math.min(parsed, currentQty));

  // 0 is the server's delete path — never autosave it.
  if (clamped === 0) return { action: 'ignore' };

  return { action: 'save', qty: clamped };
}
