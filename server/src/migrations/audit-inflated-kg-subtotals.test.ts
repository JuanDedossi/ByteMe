import { describe, expect, it } from 'vitest';
import {
  classifyKgSubtotal,
  correctKgSubtotal,
  inflatedKgSubtotal,
} from './audit-inflated-kg-subtotals';

describe('classifyKgSubtotal', () => {
  it('classifies a correct kg line (createSale formula) as ok', () => {
    // 500g at $4500/kg -> correct subtotal (500/1000)*4500 = 2250
    expect(
      classifyKgSubtotal({ quantity: 500, unitPrice: 4500, subtotal: 2250 }),
    ).toBe('ok');
  });

  it('classifies a pre-fix edited kg line as inflated', () => {
    // 250g at $4500/kg edited pre-fix -> stored 250*4500 = 1,125,000 instead of 1125
    expect(
      classifyKgSubtotal({ quantity: 250, unitPrice: 4500, subtotal: 1125000 }),
    ).toBe('inflated');
  });

  it('tolerates cent-level rounding drift from the proportional fix', () => {
    // post-fix lines recompute (subtotal/qty)*newQty; a one-cent drift stays ok
    expect(
      classifyKgSubtotal({ quantity: 250, unitPrice: 4500, subtotal: 1125.01 }),
    ).toBe('ok');
  });

  it('classifies a subtotal matching neither formula as anomaly', () => {
    expect(
      classifyKgSubtotal({ quantity: 100, unitPrice: 1000, subtotal: 999 }),
    ).toBe('anomaly');
  });

  it('treats a zero-price line as ok (correct and inflated coincide)', () => {
    expect(
      classifyKgSubtotal({ quantity: 500, unitPrice: 0, subtotal: 0 }),
    ).toBe('ok');
  });

  it('matches values rounded to 2 decimals as ok', () => {
    // 100g at $1999.999/kg -> roundCurrency(199.9999) = 200
    expect(
      classifyKgSubtotal({ quantity: 100, unitPrice: 1999.999, subtotal: 200 }),
    ).toBe('ok');
  });
});

describe('subtotal formulas', () => {
  it('correctKgSubtotal divides grams by 1000', () => {
    expect(correctKgSubtotal(250, 4500)).toBe(1125);
  });

  it('inflatedKgSubtotal multiplies grams directly (the pre-fix bug)', () => {
    expect(inflatedKgSubtotal(250, 4500)).toBe(1125000);
  });
});
