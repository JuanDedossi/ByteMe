import { describe, expect, it } from 'vitest';
import { buildComplementsPayload } from './complements-payload';

describe('buildComplementsPayload', () => {
  it('returns an empty array (never undefined) when there are no rows', () => {
    // Regression: the modals used to send `complements: undefined` when the
    // last row was removed, so the server skipped the field on edit and the
    // removal never persisted. An explicit empty array clears them.
    expect(buildComplementsPayload([])).toEqual([]);
  });

  it('maps rows to { complementId, quantity } with parsed numbers', () => {
    expect(
      buildComplementsPayload([
        { complementId: 'c1', quantity: '2' },
        { complementId: 'c2', quantity: '0.5' },
      ]),
    ).toEqual([
      { complementId: 'c1', quantity: 2 },
      { complementId: 'c2', quantity: 0.5 },
    ]);
  });
});
