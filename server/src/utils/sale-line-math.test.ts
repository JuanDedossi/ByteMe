import { describe, it, expect } from 'vitest';
import { lineSubtotalForQuantity } from './sale-line-math';

describe('lineSubtotalForQuantity', () => {
  it('scales a kg line by grams, not by the per-kg price (regression: 1000x inflation)', () => {
    // Line created via createSale: 500g of a $900/kg recipe.
    // createSale stores subtotal = (500/1000) * 900 = $450 with quantity in
    // grams. Reducing to 250g must yield $225 — NOT unitPrice * newQty = 225000.
    const line = { quantity: 500, unitPrice: 900, subtotal: 450 };
    expect(lineSubtotalForQuantity(line, 250)).toBe(225);
  });

  it('agrees with createSale kg formula for the edited quantity', () => {
    // createSale for 750g at $1200/kg: (750/1000) * 1200 = $900.
    const line = { quantity: 1000, unitPrice: 1200, subtotal: 1200 };
    expect(lineSubtotalForQuantity(line, 750)).toBe(900);
  });

  it('keeps unit lines linear in quantity', () => {
    const line = { quantity: 3, unitPrice: 50, subtotal: 150 };
    expect(lineSubtotalForQuantity(line, 1)).toBe(50);
  });

  it('scales fractional unit lines exactly', () => {
    const line = { quantity: 2, unitPrice: 50, subtotal: 100 };
    expect(lineSubtotalForQuantity(line, 0.5)).toBe(25);
  });

  it('uses the stored subtotal as the pricing basis, tolerating stale unitPrice', () => {
    // unitPrice snapshots can drift after a recipe price change; the stored
    // subtotal is the line's source of truth. 800g stored at $720 → 400g.
    const line = { quantity: 800, unitPrice: 1500, subtotal: 720 };
    expect(lineSubtotalForQuantity(line, 400)).toBe(360);
  });
});
