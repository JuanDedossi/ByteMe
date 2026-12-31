import { describe, expect, it } from 'vitest';
import { resolveLineQtyInput } from './line-qty';

describe('resolveLineQtyInput', () => {
  it('ignores the empty string (intermediate mobile editing state)', () => {
    expect(resolveLineQtyInput('', 3)).toEqual({ action: 'ignore' });
  });

  it('ignores non-numeric input', () => {
    expect(resolveLineQtyInput('abc', 3)).toEqual({ action: 'ignore' });
  });

  it('NEVER saves a quantity of 0 — deletion is explicit via the trash icon', () => {
    // Regression: 0 used to be sent, and the server routes qty 0 to
    // removeLineFromSale, silently deleting the sale line.
    expect(resolveLineQtyInput('0', 3)).toEqual({ action: 'ignore' });
  });

  it('ignores negative input (clamps to 0 → the delete path)', () => {
    expect(resolveLineQtyInput('-2', 3)).toEqual({ action: 'ignore' });
  });

  it('clamps increases to the current quantity (decrease-only)', () => {
    expect(resolveLineQtyInput('10', 3)).toEqual({ action: 'save', qty: 3 });
  });

  it('saves valid fractional and integer decreases', () => {
    expect(resolveLineQtyInput('2.5', 3)).toEqual({ action: 'save', qty: 2.5 });
    expect(resolveLineQtyInput('1', 3)).toEqual({ action: 'save', qty: 1 });
  });
});
