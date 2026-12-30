import { roundCurrency } from './currency';

/**
 * Money fields of a stored sale line that matter for quantity edits.
 *
 * `unitPrice` is per-KG for sellUnit='kg' recipe lines (the quantity is in
 * GRAMS), and per-unit for unit recipes and trays.
 */
export interface SaleLineMoney {
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

/**
 * Subtotal for a sale line at a new quantity.
 *
 * The stored subtotal already encodes the line's correct pricing basis
 * (per-gram for kg recipe lines, per-unit for unit recipes and trays), so it
 * is scaled proportionally. Multiplying `unitPrice` by the new quantity would
 * inflate kg lines 1000x: `unitPrice` is per-KG for those lines while the
 * quantity is in grams, and createSale divides by 1000 when it first computes
 * the subtotal. Scaling also keeps legacy lines correct without requiring a
 * sellUnit snapshot on the stored document.
 */
export function lineSubtotalForQuantity(
  line: SaleLineMoney,
  newQty: number,
): number {
  return roundCurrency((line.subtotal / line.quantity) * newQty);
}
