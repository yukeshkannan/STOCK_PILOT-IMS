const { logger } = require('./logger');

const INSECURE_DEFAULT_SECRETS = [
  'stockpilot_super_secret_jwt_key_2026',
  'stockpilot_refresh_secret_key_2026',
  'stockpilot_jwt_prod_secret_key_2026',
  'stockpilot_jwt_refresh_prod_secret_key_2026',
  'adminpassword123',
  'rootpassword',
  'password123',
  'secret',
  'jwt_secret'
];

function isInsecureValue(val, minLength = 1) {
  const cleaned = String(val || '').trim();
  if (!cleaned || cleaned.length < minLength) return true;
  if (INSECURE_DEFAULT_SECRETS.includes(cleaned)) return true;
  if (/^(your_|change_me|changeme|placeholder)/i.test(cleaned)) return true;
  return false;
}

/**
 * Validates that production environments do not boot with missing, weak, or default secrets.
 * Fails fast (throws) in production to prevent token forgery and unauthorized access.
 */
function validateProductionSecrets() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) return;

  const errors = [];

  if (isInsecureValue(process.env.JWT_SECRET, 32)) {
    errors.push('JWT_SECRET is missing, shorter than 32 chars, or set to a known default.');
  }

  if (process.env.JWT_REFRESH_SECRET !== undefined && isInsecureValue(process.env.JWT_REFRESH_SECRET, 32)) {
    errors.push('JWT_REFRESH_SECRET is shorter than 32 chars or set to a known default.');
  }

  const isMysql = process.env.DB_DIALECT === 'mysql' || Boolean(process.env.DB_HOST);
  if (isMysql && isInsecureValue(process.env.DB_PASSWORD, 8)) {
    errors.push('DB_PASSWORD is missing, shorter than 8 chars, or set to a known default.');
  }

  if (process.env.SUPERADMIN_PASSWORD && isInsecureValue(process.env.SUPERADMIN_PASSWORD, 12)) {
    errors.push('SUPERADMIN_PASSWORD is shorter than 12 chars or set to a known default.');
  }

  if (errors.length > 0) {
    const message =
      'FATAL SECURITY CONFIGURATION ERROR:\n- ' +
      errors.join('\n- ') +
      '\nRun "node scripts/generate-secrets.js --apply" to generate cryptographically strong secrets.';
    logger.error(message);
    throw new Error(message);
  }
}

module.exports = {
  validateProductionSecrets,
  isInsecureValue,
  INSECURE_DEFAULT_SECRETS
};
