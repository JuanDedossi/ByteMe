import { describe, expect, it } from 'vitest';
import { CreateRecipeSchema, UpdateRecipeSchema } from './schemas';

const VALID_ID = '507f1f77bcf86cd799439011';

describe('subRecipe id validation (P1-11)', () => {
  it('rejects a malformed subRecipe id at the schema layer (400, not a CastError)', () => {
    const result = CreateRecipeSchema.safeParse({
      name: 'Receta',
      profitRuleId: VALID_ID,
      subRecipes: [{ recipeId: 'not-an-object-id', quantity: 100 }],
    });
    expect(result.success).toBe(false);
  });

  it('accepts a well-formed 24-hex subRecipe id', () => {
    const result = CreateRecipeSchema.safeParse({
      name: 'Receta',
      profitRuleId: VALID_ID,
      subRecipes: [{ recipeId: VALID_ID, quantity: 100 }],
    });
    expect(result.success).toBe(true);
  });

  it('UpdateRecipeSchema rejects malformed subRecipe ids too', () => {
    const result = UpdateRecipeSchema.safeParse({
      subRecipes: [{ recipeId: 'zzz', quantity: 1 }],
    });
    expect(result.success).toBe(false);
  });
});
