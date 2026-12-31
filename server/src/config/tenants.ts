import crypto from 'crypto';

export interface TenantConfig {
  pin: string;
  dbName: string;
  label: string;
}

let _tenants: TenantConfig[] | null = null;

export function getTenants(): TenantConfig[] {
  if (_tenants !== null) return _tenants;

  const raw = process.env.USERS;
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed) && parsed.length > 0) {
        _tenants = parsed as TenantConfig[];
        return _tenants;
      }
    } catch {
      console.error('[tenants] Invalid USERS env var — falling back to APP_SECRET mode');
    }
  }

  // Fallback: single user from APP_SECRET (backward compatible)
  const secret = process.env.APP_SECRET;
  const dbName = process.env.DB_NAME || 'byteme';
  if (secret) {
    _tenants = [{ pin: secret, dbName, label: 'default' }];
  } else {
    // Dev mode: no auth
    _tenants = [];
  }

  return _tenants;
}

export function resolveTenantByPin(pin: string): TenantConfig | null {
  const tenants = getTenants();
  let matched: TenantConfig | null = null;
  const pinBuf = Buffer.from(pin);

  // Timing-safe comparison against every configured tenant, with no
  // early exit, so response time cannot reveal which position matched
  // (mirrors authMiddleware).
  for (const tenant of tenants) {
    try {
      const tenantPinBuf = Buffer.from(tenant.pin);
      if (
        tenantPinBuf.length === pinBuf.length &&
        crypto.timingSafeEqual(tenantPinBuf, pinBuf) &&
        matched === null
      ) {
        matched = tenant;
      }
    } catch {
      // ignorar entradas inválidas
    }
  }

  return matched;
}

/**
 * Production fail-closed guard: serving with NODE_ENV=production and no
 * auth configured (no USERS, no APP_SECRET) would leave the whole API
 * open on the silently-default database. Refuse to operate instead.
 */
export function assertAuthConfiguredForProduction(): void {
  if (process.env.NODE_ENV === 'production' && getTenants().length === 0) {
    throw new Error(
      'Refusing to start: NODE_ENV=production but no auth is configured (set USERS or APP_SECRET).',
    );
  }
}

// Reset cache (useful for tests)
export function _resetTenantsCache(): void {
  _tenants = null;
}
