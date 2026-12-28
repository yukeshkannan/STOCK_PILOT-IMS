// Central configuration and session state for StockPilot Sandbox Mode.
// Works in two modes:
//   1. Explicit via VITE_DEMO_MODE=true (zero latency, skips backend probe)
//   2. Auto-fallback when the AWS backend /health endpoint is unreachable or times out

export const SANDBOX_EVENT = 'stockpilot_sandbox_changed';
export const DEMO_TOKEN_PREFIX = 'demo-token-';

const BACKEND_STATUS_KEY = 'stockpilot_backend_status';
const DEMO_SESSION_KEY = 'stockpilot_demo_session';
const HEALTH_TTL_MS = 5 * 60 * 1000; // 5 minutes
const HEALTH_TIMEOUT_MS = 2500;

export function isEnvDemoForced() {
  return String(import.meta.env.VITE_DEMO_MODE || '').trim().toLowerCase() === 'true';
}

export function isDemoToken(token) {
  return typeof token === 'string' && token.startsWith(DEMO_TOKEN_PREFIX);
}

export function getDemoSessionMode() {
  try {
    return localStorage.getItem(DEMO_SESSION_KEY);
  } catch {
    return null;
  }
}

export function getCachedBackendStatus() {
  if (isEnvDemoForced()) {
    return 'offline';
  }
  try {
    const raw = sessionStorage.getItem(BACKEND_STATUS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.checkedAt !== 'number') return null;
    if (Date.now() - parsed.checkedAt > HEALTH_TTL_MS) return null;
    return parsed.status === 'live' ? 'live' : 'offline';
  } catch {
    return null;
  }
}

function setCachedBackendStatus(status) {
  try {
    sessionStorage.setItem(
      BACKEND_STATUS_KEY,
      JSON.stringify({ status, checkedAt: Date.now() })
    );
  } catch {
    // ignore storage errors
  }
}

export function clearBackendStatusCache() {
  try {
    sessionStorage.removeItem(BACKEND_STATUS_KEY);
  } catch {
    // ignore storage errors
  }
}

export function emitSandboxChange() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SANDBOX_EVENT, { detail: getSandboxState() }));
  }
}

export function isSandboxActive() {
  if (isEnvDemoForced()) return true;
  if (getDemoSessionMode()) return true;
  try {
    if (isDemoToken(localStorage.getItem('stockpilot_token'))) return true;
  } catch {
    // ignore
  }
  return getCachedBackendStatus() === 'offline';
}

export function getSandboxState() {
  const forced = isEnvDemoForced();
  const cached = getCachedBackendStatus();
  const sessionMode = getDemoSessionMode();
  let tokenIsDemo = false;
  try {
    tokenIsDemo = isDemoToken(localStorage.getItem('stockpilot_token'));
  } catch {
    tokenIsDemo = false;
  }

  const active = forced || Boolean(sessionMode) || tokenIsDemo || cached === 'offline';
  let reason = 'live';
  if (forced) {
    reason = 'forced';
  } else if (cached === 'offline' || sessionMode === 'offline') {
    reason = 'offline';
  } else if (sessionMode === 'manual' || tokenIsDemo) {
    reason = 'manual';
  }

  return {
    active,
    reason, // 'forced' | 'offline' | 'manual' | 'live'
    forced,
    backendStatus: forced ? 'offline' : (cached || 'unknown')
  };
}

let inFlightProbe = null;

export async function probeBackendHealth({ force = false, timeoutMs = HEALTH_TIMEOUT_MS } = {}) {
  if (isEnvDemoForced()) {
    return 'offline';
  }

  if (!force) {
    const cached = getCachedBackendStatus();
    if (cached) return cached;
  }

  if (inFlightProbe && !force) {
    return inFlightProbe;
  }

  const apiBase = import.meta.env.VITE_API_URL
    ? import.meta.env.VITE_API_URL.replace(/\/$/, '')
    : '';
  const healthUrl = `${apiBase}/health`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  inFlightProbe = (async () => {
    try {
      const res = await fetch(healthUrl, {
        method: 'GET',
        signal: controller.signal,
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      });

      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        setCachedBackendStatus('offline');
        emitSandboxChange();
        return 'offline';
      }

      const data = await res.json().catch(() => null);
      const isUp = data && (data.status === 'UP' || data.status === 'ok' || data.success === true);
      const status = isUp ? 'live' : 'offline';
      setCachedBackendStatus(status);
      emitSandboxChange();
      return status;
    } catch {
      setCachedBackendStatus('offline');
      emitSandboxChange();
      return 'offline';
    } finally {
      clearTimeout(timer);
      inFlightProbe = null;
    }
  })();

  return inFlightProbe;
}

export function markBackendOffline() {
  if (getCachedBackendStatus() !== 'offline') {
    setCachedBackendStatus('offline');
    emitSandboxChange();
  }
}

export function markDemoSessionActive(reason = 'manual') {
  try {
    localStorage.setItem(DEMO_SESSION_KEY, reason);
  } catch {
    // ignore
  }
  emitSandboxChange();
}

export function clearDemoSession() {
  try {
    localStorage.removeItem(DEMO_SESSION_KEY);
    const tok = localStorage.getItem('stockpilot_token');
    if (isDemoToken(tok)) {
      localStorage.removeItem('stockpilot_token');
      localStorage.removeItem('stockpilot_refresh_token');
      localStorage.removeItem('stockpilot_user');
    }
  } catch {
    // ignore
  }
  emitSandboxChange();
}

export function buildDemoCredentials(role = 'ADMIN', tenantSnapshot = null) {
  const normalizedRole = String(role || 'ADMIN').toUpperCase();
  const baseTenantId = tenantSnapshot?.id || 1;
  const companyName = tenantSnapshot?.companyName || 'Kaveri Retail Group';
  const companyCode = tenantSnapshot?.companyCode || 'KAVERI';
  const plan = tenantSnapshot?.plan || 'PRO';
  const tenantCreatedAt = tenantSnapshot?.createdAt || new Date(Date.now() - 45 * 86400000).toISOString();

  const roleProfiles = {
    ADMIN: {
      id: 101,
      firstName: 'Karthik',
      lastName: 'Subramanian',
      email: 'karthik@kaveriretail.demo',
      roleName: 'ADMIN',
      warehouseId: null,
      warehouseName: null,
      isSuperAdmin: false,
      permissions: [
        'dashboard:view', 'products:view', 'products:manage', 'inventory:view',
        'inventory:manage', 'inventory:transfer', 'warehouses:view', 'warehouses:manage',
        'purchases:view', 'purchases:manage', 'sales:view', 'sales:manage',
        'finance:view', 'finance:manage', 'reports:view', 'users:manage', 'settings:manage'
      ],
      landingRoute: '/dashboard'
    },
    MANAGER: {
      id: 102,
      firstName: 'Priya',
      lastName: 'Nair',
      email: 'priya.chennai@kaveriretail.demo',
      roleName: 'MANAGER',
      warehouseId: 2,
      warehouseName: 'Chennai T. Nagar Outlet',
      isSuperAdmin: false,
      permissions: [
        'products:view', 'inventory:view', 'inventory:manage', 'inventory:transfer',
        'warehouses:view', 'purchases:view', 'sales:view', 'sales:manage', 'reports:view'
      ],
      landingRoute: '/warehouses'
    },
    STAFF: {
      id: 103,
      firstName: 'Arun',
      lastName: 'Prakash',
      email: 'arun.pos@kaveriretail.demo',
      roleName: 'STAFF',
      warehouseId: 1,
      warehouseName: 'Coimbatore Central Hub',
      isSuperAdmin: false,
      permissions: ['products:view', 'inventory:view', 'sales:view', 'sales:manage'],
      landingRoute: '/sales/new'
    },
    SUPER_ADMIN: {
      id: 1,
      firstName: 'Vikram',
      lastName: 'Rajan',
      email: 'superadmin@stockpilot.demo',
      roleName: 'SUPER_ADMIN',
      warehouseId: null,
      warehouseName: null,
      isSuperAdmin: true,
      permissions: ['*'],
      landingRoute: '/admin'
    }
  };

  const profile = roleProfiles[normalizedRole] || roleProfiles.ADMIN;
  const user = {
    id: profile.id,
    firstName: profile.firstName,
    lastName: profile.lastName,
    name: `${profile.firstName} ${profile.lastName}`,
    email: profile.email,
    roleName: profile.roleName,
    role: profile.roleName,
    isSuperAdmin: profile.isSuperAdmin,
    isProfileCompleted: true,
    tenantId: profile.isSuperAdmin ? null : baseTenantId,
    companyName: profile.isSuperAdmin ? 'StockPilot Platform' : companyName,
    companyCode: profile.isSuperAdmin ? 'PLATFORM' : companyCode,
    plan: profile.isSuperAdmin ? 'ENTERPRISE' : plan,
    tenantCreatedAt,
    warehouseId: profile.warehouseId,
    warehouseName: profile.warehouseName,
    permissions: profile.permissions,
    isDemo: true
  };

  const tokens = {
    accessToken: `${DEMO_TOKEN_PREFIX}access-${normalizedRole.toLowerCase()}`,
    refreshToken: `${DEMO_TOKEN_PREFIX}refresh-${normalizedRole.toLowerCase()}`
  };

  return { user, tokens, landingRoute: profile.landingRoute };
}

export function enterDemoMode(role = 'ADMIN', tenantSnapshot = null) {
  const { user, tokens, landingRoute } = buildDemoCredentials(role, tenantSnapshot);
  const cached = getCachedBackendStatus();
  const reason = isEnvDemoForced() || cached === 'offline' ? 'offline' : 'manual';

  try {
    localStorage.setItem('stockpilot_user', JSON.stringify(user));
    localStorage.setItem('stockpilot_token', tokens.accessToken);
    localStorage.setItem('stockpilot_refresh_token', tokens.refreshToken);
    localStorage.setItem(DEMO_SESSION_KEY, reason);
  } catch {
    // ignore storage errors
  }

  emitSandboxChange();
  return { user, tokens, landingRoute };
}
