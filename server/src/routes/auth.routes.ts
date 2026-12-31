import { Router, Request, Response } from 'express';
import { getTenants, resolveTenantByPin } from '../config/tenants';

const router = Router();

router.get('/', async (_req: Request, res: Response) => {
  // Preferred transport: the PIN travels in the x-app-token header, never
  // in the URL (query strings end up in proxy/Vercel access logs). The
  // query-string fallback only exists so PWA-cached clients can still log
  // in until they update; remove it once cached clients age out.
  const rawHeader = _req.headers['x-app-token'];
  const headerPin = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
  const queryPin = typeof _req.query.pin === 'string' ? _req.query.pin : undefined;

  let pin: string | undefined;
  if (typeof headerPin === 'string' && headerPin.length > 0) {
    pin = headerPin;
  } else {
    pin = queryPin;
    if (pin !== undefined) {
      console.warn('[auth] PIN via query string is deprecated — use the x-app-token header');
    }
  }

  if (!pin) {
    return res.status(401).json({ success: false, error: 'No autorizado' });
  }

  const tenants = getTenants();

  // Dev mode: sin auth configurado. In production this would leave the
  // API fully open on the default DB, so refuse instead (fail closed).
  if (tenants.length === 0) {
    if (process.env.NODE_ENV === 'production') {
      return res.status(503).json({ success: false, error: 'Auth no configurado' });
    }
    return res.json({ status: 'ok', user: 'dev', timestamp: new Date().toISOString() });
  }

  const tenant = resolveTenantByPin(pin);
  if (!tenant) {
    return res.status(401).json({ success: false, error: 'No autorizado' });
  }

  res.json({
    status: 'ok',
    user: tenant.label,
    timestamp: new Date().toISOString(),
  });
});

export default router;
