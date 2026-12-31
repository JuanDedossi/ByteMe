// Pin server timezone BEFORE any Date/timestamp code runs. Vercel runs
// serverless functions in UTC; without this, local-time date logic in
// sales.stats / sales.routes would compute week/month boundaries in UTC,
// shifting the weekly counter by the TZ offset for users not on UTC.
// Always force Argentina TZ — no override path — so a stray TZ env var
// (set explicitly or implicitly by Vercel) can never shift our date math.
process.env.TZ = 'America/Argentina/Buenos_Aires';

import app from './app';
import { connectDB } from './db';
import { assertAuthConfiguredForProduction } from './config/tenants';
import { runRenameMarginToMarkupMigration } from './migrations/rename-margin-to-markup';
import { runAuditZeroYieldAndEmptyTraysMigration } from './migrations/audit-zero-yield-and-empty-trays';
import { runBackfillDeletedAtMigration } from './migrations/backfill-deleted-at';

const port = process.env.PORT || 3001;

async function main() {
  // Fail closed: production without auth configured would serve the whole
  // API open on the default DB.
  assertAuthConfiguredForProduction();

  await connectDB();

  try {
    await runRenameMarginToMarkupMigration();
  } catch (err) {
    console.error('Migration margin→markup failed (non-fatal):', err);
  }

  try {
    await runAuditZeroYieldAndEmptyTraysMigration();
  } catch (err) {
    console.error('Audit migration failed (non-fatal):', err);
  }

  try {
    await runBackfillDeletedAtMigration();
  } catch (err) {
    console.error('Deleted-at backfill migration failed (non-fatal):', err);
  }

  app.listen(port, () => {
    console.log(`Server running on http://localhost:${port}`);
  });
}

main().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
