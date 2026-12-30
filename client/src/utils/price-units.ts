/**
 * Convert a price as DISPLAYED on a card into the value the API expects for
 * `customSellingPrice` / `sellingPrice`.
 *
 * kg recipes display pricePer100g, but the API stores the price per-KG (see
 * the server's recipes service). Unit recipes display the value the API
 * already expects. Single source of truth for the convention used by
 * RecipeStockCard and RecipeCard inline price editors.
 */
export function displayPriceToApiPrice(
  displayPrice: number,
  sellUnit: string,
): number {
  return sellUnit === 'kg' ? displayPrice * 10 : displayPrice;
}
