import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { getTenants, TenantConfig } from '../config/tenants';
import { runWithTenant } from './tenant-context';

export function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const tenants = getTenants();

  // Dev mode: sin auth configurado → pasa todo. In production this would
  // leave the API fully open on the default DB, so refuse instead (fail
  // closed; main.ts also refuses to start).
  if (tenants.length === 0) {
    if (process.env.NODE_ENV === 'production') {
      res.status(503).json({ success: false, error: 'Auth no configurado' });
      return;
    }
    next();
    return;
  }

  const token = req.headers['x-app-token'];

  if (!token || typeof token !== 'string') {
    res.status(401).json({ success: false, error: 'No autorizado' });
    return;
  }

  // Timing-safe comparison contra todos los tenants configurados
  let matchedTenant: TenantConfig | null = null;
  const tokenBuf = Buffer.from(token);

  for (const tenant of tenants) {
    try {
      const pinBuf = Buffer.from(tenant.pin);
      if (
        pinBuf.length === tokenBuf.length &&
        crypto.timingSafeEqual(pinBuf, tokenBuf)
      ) {
        if (!matchedTenant) matchedTenant = tenant;
      }
    } catch {
      // ignorar entradas inválidas
    }
  }

  if (!matchedTenant) {
    res.status(401).json({ success: false, error: 'No autorizado' });
    return;
  }

  const tenant = matchedTenant;
  runWithTenant({ dbName: tenant.dbName, label: tenant.label }, () => next());
}
