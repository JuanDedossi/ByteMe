import { describe, it, expect } from 'vitest';
import { displayPriceToApiPrice } from './price-units';

describe('displayPriceToApiPrice', () => {
  it('converts a displayed per-100g price to per-kg for kg recipes', () => {
    // Card shows $450 per 100g; the API expects customSellingPrice per kg.
    expect(displayPriceToApiPrice(450, 'kg')).toBe(4500);
  });

  it('passes unit recipe prices through unchanged', () => {
    expect(displayPriceToApiPrice(50, 'unidad')).toBe(50);
  });

  it('round-trips the card display: accepting the prefilled per-100g value keeps the per-kg price', () => {
    // Regression (RecipeCard): the editor used to prefill the per-kg price
    // ($900) while the card displayed per-100g ($90); saving the displayed
    // figure then dropped the price 10x. Prefill + convert must preserve it.
    const displayed = 90;
    expect(displayPriceToApiPrice(displayed, 'kg')).toBe(900);
  });
});
