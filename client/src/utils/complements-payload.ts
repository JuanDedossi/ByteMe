export interface ComplementRowInput {
  complementId: string;
  quantity: string;
}

export interface ComplementPayloadItem {
  complementId: string;
  quantity: number;
}

/**
 * Complements payload for recipe/tray create and edit.
 *
 * ALWAYS returns an array — empty when there are no rows. The form modals
 * used to send `complements: undefined` when the last row was removed, and
 * the server skips `undefined` fields on edit (partial-update semantics),
 * so removing every complement silently never persisted. An explicit empty
 * array clears them.
 */
export function buildComplementsPayload(
  rows: ComplementRowInput[],
): ComplementPayloadItem[] {
  return rows.map((row) => ({
    complementId: row.complementId,
    quantity: parseFloat(row.quantity),
  }));
}
