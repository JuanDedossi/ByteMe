import {
  getProfitRuleModel,
  ProfitRuleDocument,
} from '../models/profit-rule.model';
import { getRecipeModel } from '../models/recipe.model';
import { getTrayModel } from '../models/tray.model';
import { exactNamePattern } from '../utils/normalize';

export interface CreateProfitRuleInput {
  name: string;
  description?: string;
  markupPercentage: number;
}

export interface UpdateProfitRuleInput {
  name?: string;
  description?: string;
  markupPercentage?: number;
}

export async function findAllProfitRules(): Promise<ProfitRuleDocument[]> {
  const ProfitRule = getProfitRuleModel();
  const result = await ProfitRule.find().sort({ name: 1 }).exec();
  return result as ProfitRuleDocument[];
}

export async function findProfitRuleById(
  id: string,
): Promise<ProfitRuleDocument> {
  const ProfitRule = getProfitRuleModel();
  const rule = await ProfitRule.findById(id).exec();
  if (!rule) {
    throw { status: 404, message: 'Profit rule not found' };
  }
  return rule as ProfitRuleDocument;
}

/**
 * Batch fetch for enrichment: one $in query instead of one query per rule.
 * A missing rule is simply absent from the result — callers detect it via
 * their map lookup and throw their own 404 (same behavior as before).
 */
export async function findProfitRulesByIds(
  ids: string[],
): Promise<ProfitRuleDocument[]> {
  const ProfitRule = getProfitRuleModel();
  if (ids.length === 0) return [];
  return (await ProfitRule.find({
    _id: { $in: ids },
  }).exec()) as ProfitRuleDocument[];
}

/**
 * A profit rule referenced by any recipe or tray must not be deleted:
 * enrichment resolves the rule and throws 404 when it is gone, which
 * breaks GET /recipes, trays and createSale.
 */
export async function checkProfitRuleInUse(id: string): Promise<boolean> {
  const [recipeCount, trayCount] = await Promise.all([
    getRecipeModel().countDocuments({ profitRuleId: id }).exec(),
    getTrayModel().countDocuments({ profitRuleId: id }).exec(),
  ]);
  return recipeCount > 0 || trayCount > 0;
}

export async function createProfitRule(
  dto: CreateProfitRuleInput,
): Promise<ProfitRuleDocument> {
  const ProfitRule = getProfitRuleModel();
  const existing = await ProfitRule.findOne({
    name: { $regex: exactNamePattern(dto.name), $options: 'i' },
  }).exec();
  if (existing) {
    throw {
      status: 409,
      message: `Ya existe una regla con el nombre "${dto.name}"`,
    };
  }
  const result = await ProfitRule.create({ ...dto, isDefault: false });
  return result as ProfitRuleDocument;
}

export async function updateProfitRule(
  id: string,
  dto: UpdateProfitRuleInput,
): Promise<ProfitRuleDocument> {
  const ProfitRule = getProfitRuleModel();
  const rule = await findProfitRuleById(id);

  if (dto.name && dto.name !== rule.name) {
    const existing = await ProfitRule.findOne({
      name: { $regex: exactNamePattern(dto.name), $options: 'i' },
      _id: { $ne: id },
    }).exec();
    if (existing) {
      throw {
        status: 409,
        message: `Ya existe una regla con el nombre "${dto.name}"`,
      };
    }
  }

  const updated = (await ProfitRule.findByIdAndUpdate(
    id,
    { $set: dto },
    { new: true },
  ).exec()) as ProfitRuleDocument | null;
  if (!updated) {
    throw { status: 404, message: 'Regla de ganancia no encontrada' };
  }
  return updated;
}

export async function deleteProfitRule(id: string): Promise<void> {
  const ProfitRule = getProfitRuleModel();
  await findProfitRuleById(id);
  const inUse = await checkProfitRuleInUse(id);
  if (inUse) {
    throw {
      status: 409,
      message:
        'No se puede eliminar una regla de ganancia en uso por recetas o bandejas',
    };
  }
  await ProfitRule.findByIdAndDelete(id).exec();
}
