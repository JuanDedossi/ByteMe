import { afterEach, describe, expect, it } from 'vitest';
import {
  _resetTenantsCache,
  assertAuthConfiguredForProduction,
  resolveTenantByPin,
} from './tenants';

const USERS_FIXTURE = JSON.stringify([
  { pin: '1234', dbName: 'db-one', label: 'Tenant One' },
  { pin: '5678', dbName: 'db-two', label: 'Tenant Two' },
]);

const ORIGINAL_ENV = {
  USERS: process.env.USERS,
  APP_SECRET: process.env.APP_SECRET,
  NODE_ENV: process.env.NODE_ENV,
};

afterEach(() => {
  for (const [key, value] of Object.entries(ORIGINAL_ENV)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
  _resetTenantsCache();
});

describe('resolveTenantByPin (existing behavior preserved)', () => {
  it('resolves the tenant whose pin matches', () => {
    process.env.USERS = USERS_FIXTURE;
    _resetTenantsCache();
    const tenant = resolveTenantByPin('1234');
    expect(tenant?.dbName).toBe('db-one');
    expect(tenant?.label).toBe('Tenant One');
  });

  it('returns null for an unknown pin', () => {
    process.env.USERS = USERS_FIXTURE;
    _resetTenantsCache();
    expect(resolveTenantByPin('0000')).toBeNull();
  });

  it('returns null for a pin of different length (length-guard branch)', () => {
    process.env.USERS = USERS_FIXTURE;
    _resetTenantsCache();
    expect(resolveTenantByPin('123456')).toBeNull();
  });
});

describe('assertAuthConfiguredForProduction', () => {
  it('throws in production when no auth is configured (fail closed)', () => {
    delete process.env.USERS;
    delete process.env.APP_SECRET;
    process.env.NODE_ENV = 'production';
    _resetTenantsCache();
    expect(() => assertAuthConfiguredForProduction()).toThrow(
      /no auth is configured/i,
    );
  });

  it('passes in production when USERS is configured', () => {
    process.env.USERS = USERS_FIXTURE;
    process.env.NODE_ENV = 'production';
    _resetTenantsCache();
    expect(() => assertAuthConfiguredForProduction()).not.toThrow();
  });

  it('passes in production with the APP_SECRET single-tenant fallback', () => {
    delete process.env.USERS;
    process.env.APP_SECRET = 'fallback-pin';
    process.env.NODE_ENV = 'production';
    _resetTenantsCache();
    expect(() => assertAuthConfiguredForProduction()).not.toThrow();
  });

  it('passes outside production with no auth (dev mode stays open)', () => {
    delete process.env.USERS;
    delete process.env.APP_SECRET;
    process.env.NODE_ENV = 'development';
    _resetTenantsCache();
    expect(() => assertAuthConfiguredForProduction()).not.toThrow();
  });
});
