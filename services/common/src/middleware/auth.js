const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { sendError } = require('../utils/response');

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;
const INTERNAL_GATEWAY_SECRET = process.env.INTERNAL_GATEWAY_SECRET || '';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '8h';
const JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

function getSigningSecret() {
  const secret = process.env.JWT_SECRET || JWT_SECRET;
  if (!secret) {
    throw new Error('FATAL: JWT_SECRET environment variable is not configured.');
  }
  return secret;
}

function getRefreshSecret() {
  const secret = process.env.JWT_REFRESH_SECRET || JWT_REFRESH_SECRET;
  if (!secret) {
    throw new Error('FATAL: JWT_REFRESH_SECRET environment variable is not configured.');
  }
  return secret;
}

function isGatewayHeaderVerified(req) {
  const expected = process.env.INTERNAL_GATEWAY_SECRET || INTERNAL_GATEWAY_SECRET;
  if (!expected) {
    return process.env.NODE_ENV !== 'production';
  }
  const received = String(req.headers['x-internal-gateway-secret'] || '');
  if (received.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(received), Buffer.from(expected));
}

function generateTokens(payload) {
  const accessToken = jwt.sign(payload, getSigningSecret(), { expiresIn: JWT_EXPIRES_IN });
  const refreshToken = jwt.sign({ userId: payload.userId, tenantId: payload.tenantId }, getRefreshSecret(), { expiresIn: JWT_REFRESH_EXPIRES_IN });
  return { accessToken, refreshToken };
}

function verifyAccessToken(token) {
  try {
    return jwt.verify(token, getSigningSecret());
  } catch (error) {
    return null;
  }
}

function verifyRefreshToken(token) {
  try {
    return jwt.verify(token, getRefreshSecret());
  } catch (error) {
    return null;
  }
}

function authenticateToken(req, res, next) {
  // Trust API Gateway context headers only when verified by shared internal gateway secret
  if (req.headers['x-user-id'] && isGatewayHeaderVerified(req)) {
    const rawTid = req.headers['x-tenant-id'];
    const parsedTid = (rawTid && rawTid !== 'null' && rawTid !== 'undefined') ? parseInt(rawTid, 10) : null;
    req.user = {
      userId: req.headers['x-user-id'],
      tenantId: parsedTid,
      tenant_id: parsedTid,
      companyCode: req.headers['x-company-code'] || null,
      companyName: req.headers['x-company-name'] || null,
      name: req.headers['x-user-name'] || null,
      email: req.headers['x-user-email'] || '',
      role: req.headers['x-user-role'],
      permissions: req.headers['x-user-permissions'] ? JSON.parse(req.headers['x-user-permissions']) : [],
      isSuperAdmin: req.headers['x-is-super-admin'] === 'true',
      isDeveloper: req.headers['x-is-developer'] === 'true' || req.headers['x-user-role'] === 'DEVELOPER'
    };
    return next();
  }

  // Direct service call with Authorization header
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return sendError(res, 'Access Denied: No authentication token provided', 401);
  }

  const decoded = verifyAccessToken(token);
  if (!decoded) {
    return sendError(res, 'Invalid or expired authentication token', 403);
  }

  req.user = decoded;
  if (req.user) {
    const tid = req.user.tenantId !== undefined ? req.user.tenantId : req.user.tenant_id;
    const parsedTid = (tid !== undefined && tid !== null && tid !== '') ? parseInt(tid, 10) : null;
    req.user.tenantId = parsedTid;
    req.user.tenant_id = parsedTid;
  }
  next();
}

module.exports = {
  generateTokens,
  verifyAccessToken,
  verifyRefreshToken,
  authenticateToken,
  JWT_SECRET,
  JWT_REFRESH_SECRET
};
