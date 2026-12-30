import mongoose from 'mongoose';
import { getTenants } from '../config/tenants';
import { connectDB } from '../db';
import { roundCurrency } from '../utils/currency';

/**
 * READ-ONLY audit: detects sale lines from kg recipes whose stored subtotal
 * was inflated 1000x by the pre-fix `updateLineQuantity` (it multiplied the
 * per-KG unitPrice by a quantity expressed in GRAMS, instead of dividing by
 * 1000 like `createSale` does — see fix commit "repair kg money math").
 *
 * Classification uses only the line's own snapshots (quantity, unitPrice,
 * subtotal):
 *   - ok:       subtotal ~= roundCurrency((quantity / 1000) * unitPrice)
 *   - inflated: subtotal ~= roundCurrency(quantity * unitPrice)   [the bug]
 *   - anomaly:  matches neither formula (manual review)
 *
 * The kg flag itself comes from the CURRENT recipe document, so lines whose
 * recipe was modified after the sale are additionally flagged for review
 * (the unit may have changed since the sale was recorded).
 *
 * This script NEVER writes to the database: it only runs `find` with
 * projections and prints a report. Run with:
 *   pnpm --filter server audit-kg-subtotals
 */

export type KgSubtotalVerdict = 'ok' | 'inflated' | 'anomaly';

export interface KgLineMoney {
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

/** Tolerance for cent-level rounding drift between stored and recomputed. */
const EPSILON = 0.05;

export function correctKgSubtotal(
  quantity: number,
  unitPrice: number,
): number {
  return roundCurrency((quantity / 1000) * unitPrice);
}

export function inflatedKgSubtotal(
  quantity: number,
  unitPrice: number,
): number {
  return roundCurrency(quantity * unitPrice);
}

export function classifyKgSubtotal(line: KgLineMoney): KgSubtotalVerdict {
  const correct = correctKgSubtotal(line.quantity, line.unitPrice);
  const inflated = inflatedKgSubtotal(line.quantity, line.unitPrice);
  if (Math.abs(line.subtotal - correct) <= EPSILON) return 'ok';
  if (Math.abs(line.subtotal - inflated) <= EPSILON) return 'inflated';
  return 'anomaly';
}

interface RawRecipe {
  _id: unknown;
  name?: string;
  sellUnit?: string;
  updatedAt?: Date | null;
}

interface RawSaleItem {
  itemType?: string;
  recipeId?: unknown;
  recipeName?: string;
  quantity?: unknown;
  unitPrice?: unknown;
  subtotal?: unknown;
}

interface RawSale {
  _id: unknown;
  createdAt?: Date | null;
  deletedAt?: Date | null;
  items?: RawSaleItem[];
}

export interface AuditLineFinding {
  saleId: string;
  saleCreatedAt: Date | null;
  saleDeleted: boolean;
  recipeId: string;
  recipeName: string;
  quantity: number;
  unitPrice: number;
  storedSubtotal: number;
  correctSubtotal: number;
  overstated: number;
  recipeModifiedAfterSale: boolean;
}

export interface DbAuditSummary {
  dbName: string;
  salesScanned: number;
  activeSales: number;
  deletedSales: number;
  kgLines: number;
  okLines: number;
  inflatedLines: number;
  anomalyLines: number;
  inflatedInActiveSales: AuditLineFinding[];
  inflatedInDeletedSales: AuditLineFinding[];
  anomalyFindings: AuditLineFinding[];
}

export async function runAuditInflatedKgSubtotalsMigration(): Promise<
  DbAuditSummary[]
> {
  const tenants = getTenants();

  const dbNames =
    tenants.length > 0
      ? tenants.map((tenant) => tenant.dbName)
      : [process.env.DB_NAME || 'byteme'];

  const summaries: DbAuditSummary[] = [];
  for (const dbName of dbNames) {
    summaries.push(await auditDb(dbName));
  }
  return summaries;
}

function asLineMoney(item: RawSaleItem): KgLineMoney | null {
  if (
    typeof item.quantity !== 'number' ||
    typeof item.unitPrice !== 'number' ||
    typeof item.subtotal !== 'number'
  ) {
    return null;
  }
  if (
    !Number.isFinite(item.quantity) ||
    !Number.isFinite(item.unitPrice) ||
    !Number.isFinite(item.subtotal)
  ) {
    return null;
  }
  return {
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    subtotal: item.subtotal,
  };
}

async function auditDb(dbName: string): Promise<DbAuditSummary> {
  const db = mongoose.connection.useDb(dbName, { useCache: true });

  const recipes = (await db
    .collection('recipes')
    .find({})
    .project({ name: 1, sellUnit: 1, updatedAt: 1 })
    .toArray()) as unknown as RawRecipe[];

  const recipeById = new Map<string, RawRecipe>(
    recipes.map((recipe) => [String(recipe._id), recipe]),
  );

  const sales = (await db
    .collection('sales')
    .find({})
    .project({ createdAt: 1, deletedAt: 1, items: 1 })
    .toArray()) as unknown as RawSale[];

  const summary: DbAuditSummary = {
    dbName,
    salesScanned: sales.length,
    activeSales: 0,
    deletedSales: 0,
    kgLines: 0,
    okLines: 0,
    inflatedLines: 0,
    anomalyLines: 0,
    inflatedInActiveSales: [],
    inflatedInDeletedSales: [],
    anomalyFindings: [],
  };

  for (const sale of sales) {
    const deleted = sale.deletedAt != null;
    if (deleted) {
      summary.deletedSales += 1;
    } else {
      summary.activeSales += 1;
    }

    for (const item of sale.items ?? []) {
      if (item?.itemType !== 'recipe' || item.recipeId == null) continue;
      const recipe = recipeById.get(String(item.recipeId));
      if (!recipe || recipe.sellUnit !== 'kg') continue;

      summary.kgLines += 1;
      const line = asLineMoney(item);
      if (!line) {
        summary.anomalyLines += 1;
        summary.anomalyFindings.push({
          saleId: String(sale._id),
          saleCreatedAt: sale.createdAt ?? null,
          saleDeleted: deleted,
          recipeId: String(item.recipeId),
          recipeName: item.recipeName ?? recipe.name ?? '(sin nombre)',
          quantity: Number(item.quantity ?? 0),
          unitPrice: Number(item.unitPrice ?? 0),
          storedSubtotal: Number(item.subtotal ?? 0),
          correctSubtotal: NaN,
          overstated: NaN,
          recipeModifiedAfterSale: recipeModifiedAfterSale(recipe, sale),
        });
        continue;
      }

      const verdict = classifyKgSubtotal(line);
      const correct = correctKgSubtotal(line.quantity, line.unitPrice);
      const finding: AuditLineFinding = {
        saleId: String(sale._id),
        saleCreatedAt: sale.createdAt ?? null,
        saleDeleted: deleted,
        recipeId: String(item.recipeId),
        recipeName: item.recipeName ?? recipe.name ?? '(sin nombre)',
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        storedSubtotal: line.subtotal,
        correctSubtotal: correct,
        overstated: roundCurrency(line.subtotal - correct),
        recipeModifiedAfterSale: recipeModifiedAfterSale(recipe, sale),
      };

      if (verdict === 'ok') {
        summary.okLines += 1;
      } else if (verdict === 'inflated') {
        summary.inflatedLines += 1;
        if (deleted) {
          summary.inflatedInDeletedSales.push(finding);
        } else {
          summary.inflatedInActiveSales.push(finding);
        }
      } else {
        summary.anomalyLines += 1;
        summary.anomalyFindings.push(finding);
      }
    }
  }

  return summary;
}

function recipeModifiedAfterSale(recipe: RawRecipe, sale: RawSale): boolean {
  return (
    recipe.updatedAt != null &&
    sale.createdAt != null &&
    recipe.updatedAt > sale.createdAt
  );
}

function fmtDate(date: Date | null): string {
  return date ? date.toISOString().slice(0, 10) : '?';
}

function fmtMoney(value: number): string {
  return Number.isFinite(value)
    ? `$${value.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : '$?';
}

function printFindingList(
  label: string,
  findings: AuditLineFinding[],
): void {
  const overstated = roundCurrency(
    findings.reduce((sum, finding) => sum + (finding.overstated ?? 0), 0),
  );
  const saleIds = new Set(findings.map((finding) => finding.saleId));
  const dates = findings
    .map((finding) => finding.saleCreatedAt)
    .filter((date): date is Date => date != null)
    .map((date) => date.getTime());
  const earliest = dates.length > 0 ? new Date(Math.min(...dates)) : null;
  const latest = dates.length > 0 ? new Date(Math.max(...dates)) : null;

  console.log(
    `INFLATED in ${label}: ${findings.length} line(s) across ${saleIds.size} sale(s) — overstated ${fmtMoney(overstated)} (dates ${fmtDate(earliest)} → ${fmtDate(latest)})`,
  );

  const reviewCount = findings.filter(
    (finding) => finding.recipeModifiedAfterSale,
  ).length;
  if (reviewCount > 0) {
    console.log(
      `  ⚠ ${reviewCount} of those line(s) have a recipe modified AFTER the sale — the sellUnit may have changed since; review before correcting`,
    );
  }

  for (const finding of findings.slice(0, 10)) {
    console.log(
      `  ${fmtDate(finding.saleCreatedAt)} sale ${finding.saleId} — "${finding.recipeName}" ${finding.quantity}g × ${fmtMoney(finding.unitPrice)}/kg → stored ${fmtMoney(finding.storedSubtotal)} (correct: ${fmtMoney(finding.correctSubtotal)})`,
    );
  }
  if (findings.length > 10) {
    console.log(`  … ${findings.length - 10} more line(s)`);
  }
}

function printSummary(summary: DbAuditSummary): void {
  console.log(`\n=== Audit inflated-kg-subtotals [${summary.dbName}] ===`);
  console.log(
    `sales scanned: ${summary.salesScanned} (active ${summary.activeSales}, deleted ${summary.deletedSales})`,
  );
  console.log(
    `kg recipe lines: ${summary.kgLines} — ok ${summary.okLines} / INFLATED ${summary.inflatedLines} / anomaly ${summary.anomalyLines}`,
  );

  if (summary.inflatedLines === 0 && summary.anomalyLines === 0) {
    console.log('no inflated or anomalous kg subtotals found.');
    return;
  }

  if (summary.inflatedInActiveSales.length > 0) {
    printFindingList('ACTIVE sales', summary.inflatedInActiveSales);
  }
  if (summary.inflatedInDeletedSales.length > 0) {
    printFindingList('deleted sales', summary.inflatedInDeletedSales);
  }

  if (summary.anomalyLines > 0) {
    console.log(
      `anomaly lines (match NEITHER formula — manual review): ${summary.anomalyLines}`,
    );
    for (const finding of summary.anomalyFindings.slice(0, 5)) {
      console.log(
        `  sale ${finding.saleId} — "${finding.recipeName}" qty ${finding.quantity} stored ${fmtMoney(finding.storedSubtotal)} (formula says ${fmtMoney(finding.correctSubtotal)})`,
      );
    }
    if (summary.anomalyFindings.length > 5) {
      console.log(`  … ${summary.anomalyFindings.length - 5} more line(s)`);
    }
  }
}

async function main(): Promise<void> {
  await connectDB();
  try {
    const summaries = await runAuditInflatedKgSubtotalsMigration();
    for (const summary of summaries) {
      printSummary(summary);
    }

    const totalInflated = summaries.reduce(
      (sum, summary) => sum + summary.inflatedLines,
      0,
    );
    const totalActiveOverstated = roundCurrency(
      summaries.reduce(
        (sum, summary) =>
          sum +
          summary.inflatedInActiveSales.reduce(
            (inner, finding) => inner + (finding.overstated ?? 0),
            0,
          ),
        0,
      ),
    );

    console.log(
      `\n=== TOTAL across ${summaries.length} database(s): ${totalInflated} inflated line(s); overstated in active sales: ${fmtMoney(totalActiveOverstated)} ===`,
    );
    console.log('READ-ONLY audit — nothing was modified.');
  } finally {
    await mongoose.disconnect();
  }
  process.exit(0);
}

if (require.main === module) {
  main().catch((err) => {
    console.error('audit-inflated-kg-subtotals failed:', err);
    process.exit(1);
  });
}
