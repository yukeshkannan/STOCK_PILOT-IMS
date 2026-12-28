const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;
const INTERNAL_GATEWAY_SECRET = process.env.INTERNAL_GATEWAY_SECRET || '';

if (process.env.NODE_ENV === 'production' && (!JWT_SECRET || JWT_SECRET.length < 32)) {
  throw new Error('FATAL: JWT_SECRET environment variable must be set (min 32 chars) in production.');
}

// Headers that must ONLY originate from the API Gateway after JWT verification
const TRUSTED_CONTEXT_HEADERS = [
  'x-user-id',
  'x-tenant-id',
  'x-company-code',
  'x-company-name',
  'x-user-role',
  'x-is-super-admin',
  'x-is-developer',
  'x-user-email',
  'x-user-name',
  'x-user-permissions',
  'x-internal-gateway-secret'
];

function authGatewayMiddleware(req, res, next) {
  // Always strip client-supplied identity/privilege headers to prevent spoofing
  for (const header of TRUSTED_CONTEXT_HEADERS) {
    delete req.headers[header];
  }

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ') && JWT_SECRET) {
    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      // Inject verified context headers to downstream microservices
      req.headers['x-user-id'] = String(decoded.userId || decoded.id || '');
      const tid = decoded.tenantId !== undefined ? decoded.tenantId : decoded.tenant_id;
      req.headers['x-tenant-id'] = (tid !== null && tid !== undefined && tid !== '') ? String(tid) : '';
      req.headers['x-company-code'] = decoded.companyCode || '';
      req.headers['x-company-name'] = decoded.companyName || '';
      req.headers['x-user-role'] = decoded.roleName || decoded.role || '';
      req.headers['x-is-super-admin'] = decoded.isSuperAdmin ? 'true' : 'false';
      req.headers['x-is-developer'] = (decoded.isDeveloper || decoded.role === 'DEVELOPER') ? 'true' : 'false';
      req.headers['x-user-email'] = decoded.email || '';
      req.headers['x-user-name'] = decoded.name || `${decoded.firstName || decoded.first_name || ''} ${decoded.lastName || decoded.last_name || ''}`.trim() || '';
      if (decoded.permissions) {
        req.headers['x-user-permissions'] = JSON.stringify(decoded.permissions);
      }
      if (INTERNAL_GATEWAY_SECRET) {
        req.headers['x-internal-gateway-secret'] = INTERNAL_GATEWAY_SECRET;
      }
    } catch {
      // Invalid/expired token - downstream service or protected route will reject if auth is required
    }
  }
  next();
}

module.exports = { authGatewayMiddleware };
