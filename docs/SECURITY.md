# StockPilot — Security & Multi-Tenancy Architecture

## 1. Multi-Tenancy Isolation Model

StockPilot enforces **Strict Logical Row-Level Multi-Tenancy**. Multiple organizations share the infrastructure, but their business data is completely isolated using tenant context checks at both the API Gateway and database querying layers.

```mermaid
graph TD
    subgraph "Untrusted Internet"
        Client["Frontend / API Client"]
    end

    subgraph "Trust Boundary 1: Edge Security"
        GW["API Gateway (Port 5000)"]
        Client -->|Bearer JWT| GW
        GW -->|1. Verify Signature with JWT_SECRET| TokenValid{Valid?}
        TokenValid -->|No| Reject[401 Unauthorized]
        TokenValid -->|Yes| Inject[Inject x-tenant-id & Context Headers]
    end

    subgraph "Trust Boundary 2: Microservice Boundary"
        Inject --> Downstream["Microservice (e.g. Inventory Service)"]
        Downstream --> CheckContext["enforceTenantIsolation Middleware<br/>Validates presence of tenant_id"]
        CheckContext --> Query["Sequelize DB Query<br/>WHERE tenant_id = req.tenantId"]
    end

    subgraph "Trust Boundary 3: Data Tier"
        Query --> DB[(Service MySQL DB)]
        DB -->|Only current tenant's rows returned| Result[Isolated Response]
    end
```

---

## 2. Authentication & JWT Context Lifecycle

### Step 1: Login Request
Users authenticate directly using their credentials without entering a manual company code:
- `email` (e.g. `admin@abc.com` or `superadmin@stockpilot.io`)
- `password`

Tenant organization context and RBAC permissions are automatically resolved on the backend through secure tenant lookup mapping.

### Step 2: Token Issuance
Auth Service verifies credentials (comparing Bcrypt hash) and returns signed JSON Web Tokens containing:
```json
{
  "userId": 104,
  "tenantId": 12,
  "companyCode": "ABC001",
  "companyName": "ABC Electronics",
  "roleName": "ADMIN",
  "isSuperAdmin": false,
  "permissions": ["inventory.view", "inventory.manage", "sales.create"],
  "iat": 1728800000,
  "exp": 1728886400
}
```

### Step 3: Gateway Context Injection & Spoofing Protection
The API Gateway first **strips any client-supplied identity/privilege headers** (`x-user-id`, `x-tenant-id`, `x-user-role`, `x-is-super-admin`, `x-is-developer`, `x-user-permissions`, `x-internal-gateway-secret`, etc.) on every inbound request. After verifying the Bearer JWT signature, it injects verified context headers forwarded downstream:
- `x-tenant-id`: Target company tenant identifier (`12`)
- `x-user-id`: Authenticated user ID (`104`)
- `x-user-role`: User role (`ADMIN`)
- `x-company-code`: Organization slug (`ABC001`)
- `x-user-permissions`: Serialized JSON array of permissions
- `x-is-super-admin`: `'true'` or `'false'`
- `x-internal-gateway-secret`: Shared secret verified via `crypto.timingSafeEqual` by `services/common/src/middleware/auth.js` so spoofed headers bypassing the gateway are rejected.

> [!IMPORTANT]
> Downstream microservices NEVER trust `req.body.tenant_id` or client-supplied `x-*` headers. Production startup fails fast (`validateProductionSecrets`) if `JWT_SECRET`, `DB_PASSWORD`, or `INTERNAL_GATEWAY_SECRET` are missing, weak, or match known defaults. All internal infrastructure and microservice ports remain private inside the Docker bridge network.

---

## 3. Defense-in-Depth Middleware Pattern

Every service relies on `services/common/src/middleware/tenantIsolation.js`:

```javascript
// Example: Scoped Query helper
const { withTenant } = require('../middleware/tenantIsolation');

// Query is guaranteed to be isolated to the caller's organization
const items = await Product.findAll({
  where: withTenant(req.tenantId, { status: 'ACTIVE' })
});
```

### Super Admin Privileges
- Super Admins (`isSuperAdmin: true`) can inspect any tenant by supplying an explicit `tenantId` query parameter or header for auditing and support.
- Standard tenant accounts are locked to their own `tenant_id` and receive `403 Forbidden` if attempting cross-tenant access.

---

## 4. Role-Based Access Control (RBAC) Matrix

| Permission Domain | `SUPER_ADMIN` | `ADMIN` | `MANAGER` | `STAFF` | `ACCOUNTANT` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Manage Organizations / Tenants** |  Full | ❌ | ❌ | ❌ | ❌ |
| **System-wide Audit Logs** |  Full | ❌ | ❌ | ❌ | ❌ |
| **Manage Company Users & Roles** |  Full |  Full | ❌ | ❌ | ❌ |
| **Product Catalog (Create/Edit)** |  Full |  Full |  Full | 👁️ View | 👁️ View |
| **Inventory & Stock Adjustments** |  Full |  Full |  Full | ❌ | 👁️ View |
| **Warehouse Transfers** |  Full |  Full |  Full | ❌ | ❌ |
| **Transfer Inward Receipt (GRN)** |  Full | ⚠️ HQ Override |  Destination Only | ❌ (Sign-Off Locked) | ❌ |
| **Purchase Orders & Intake** |  Full |  Full |  Full | ❌ | 👁️ View |
| **Sales & POS Invoicing** |  Full |  Full |  Full |  Full | 👁️ View |
| **Financial Ledger & Expenses** |  Full |  Full | 👁️ View | ❌ |  Full |

### 🔒 Central HQ Admin vs. Facility Branch Admin Scoping
StockPilot enforces clean segregation between Central Business Executives and Facility Incharges:
- **Central Shop Admin (Business Owner / Global HQ)**:
  - Identified by `role: ADMIN` with `warehouse_id: null`.
  - Retains full Global HQ jurisdiction across all fulfillment hubs, storefront builder, multi-branch finances, organization-wide user management, and company subscription settings.
  - Automatically lands on `/dashboard` (Executive Multi-Warehouse Overview).
- **Branch Admin / Facility Incharge (Location Admin)**:
  - Identified by `role: ADMIN` with an explicitly assigned `warehouse_id: INTEGER` (e.g., Chennai HUB, Karur Depot).
  - Navigation is strictly scoped to physical facility operations: *Inventory & Hub Logistics*, *Operations & Invoicing*, and facility-level *Reports & Alerts*.
  - Global executive functions (Storefront Builder, Users & RBAC, Company Settings, Subscription & Billing, Company Finances) are completely hidden and guarded by automatic URL redirects to `/warehouses`.
  - Automatically lands on `/warehouses` (Dedicated Branch Operations Hub).
  - **Tailored Terminal Experience**: The `/warehouses` page renders a dedicated **Branch Operations Hub** styled after StockPilot's signature two-column card architecture (facility avatar, terminal code, active status badge, registered address, usable capacity, incharge details, and quick stock operations), with balanced responsive KPI grids (4 columns on desktop, 2x2 on tablet) eliminating multi-facility HQ clutter.
- **Store Staff / Cashier**:
  - Identified by `role: STAFF` with `warehouse_id: INTEGER`.
  - Limited to POS billing counter (`/sales/new`), inventory lookup, and view-only transfer telemetry. Prohibited from confirming inventory intake, stock adjustments, or accessing dashboard/settings.
  - Automatically redirected to `/sales/new` on login or direct navigation.

### 🔒 Super Admin Tenant Provisioning & Password Security
- When a Super Admin provisions a new organization, an explicit, strong initial administrator password (minimum 6 characters) is strictly required.
- The organization and primary administrator are synchronously provisioned across both `tenant_db` and `auth_db` simultaneously.
- On-the-fly login fallback strictly refuses arbitrary password generation: any credential not matching the verified database hash is immediately rejected with `401 Unauthorized`.

### 🔒 Inter-Hub Transfers: Segregation of Duties
- **Origin Dispatch Protection**: Personnel or managers assigned to the origin warehouse who dispatched a transfer are prohibited from confirming destination goods receipt (`Receive Goods into Stock`).
- **Destination Verification**: Only users assigned to the destination facility (`warehouse_id === transfer.to_warehouse_id`) can physically accept items into local stock.
- **Staff vs Manager Boundary**: Store Associates & Cashiers (`STAFF`) are limited to POS billing, invoicing, and read-only transfer tracking. They cannot initiate, dispatch, or confirm inward stock intake into the inventory valuation ledger. Inward intake requires `MANAGER` or `ADMIN` authority.
- **HQ Central Override**: Global Admins (`warehouse_id: null`) can perform an explicit audited clearance (`HQ Inward Clearance`) on behalf of a destination hub when authorized, with an explicit confirmation modal preventing accidental cross-hub receipt.

---

## 5. API Hardening & Abuse Prevention

### 1. Multi-Tier Rate Limiting
- **Strict Auth & OTP Limiter**: Applies to `/api/v1/auth/login` and `/api/v1/sales/public/otp` (Max 30 requests per 15 minutes per IP). Blocks credential brute-forcing and prevents Brevo email relay credit exhaustion.
- **Tenant-Aware Limiter**: Evaluated per organization keyed on verified `x-tenant-id` (Max 600 requests per minute). Prevents noisy-neighbor starvation where one tenant's load impacts other organizations.
- **Global IP Limiter**: Gateway fallback (Max 1,000 requests per 15-minute window per IP) returning `429 Too Many Requests`.

### 2. Configurable Dynamic CORS
- API Gateway parses `CORS_ORIGIN` environment variable (comma-separated origins).
- Supports credentials while restricting cross-origin resource sharing to trusted tenant and storefront frontend domains in production.

### 3. Distributed Tracing (`x-request-id`)
- API Gateway automatically generates a cryptographically unique `x-request-id` (`sp-<timestamp>-<hex>`) if not provided by client.
- Propagates throughout all downstream microservices and response headers for seamless end-to-end audit logging.

### 4. Idempotency Support
- POS checkout and financial transactions accept `Idempotency-Key` or `x-idempotency-key`.
- Prevents double-billing or duplicate stock deduction if network retries occur.

### 5. HTTP Security Headers
- Helmet enabled on Gateway to apply HSTS, X-Content-Type-Options, Frameguard, and X-XSS-Protection.

### 6. Parameterized SQL Queries
- All databases use Sequelize ORM with prepared statements, preventing SQL injection vulnerabilities.

### 7. Production Fail-Fast Secret Validation
- Both the API Gateway and Auth Service invoke `validateProductionSecurity()` on startup (`services/common/src/utils/securityValidator.js`).
- If `NODE_ENV === 'production'`, the process exits immediately (`process.exit(1)`) if:
  - `JWT_SECRET` or `JWT_REFRESH_SECRET` is missing.
  - Secrets are under 32 characters in length.
  - Secrets match known default templates (e.g. `stockpilot_super_secret_jwt_key_2026` or placeholder values).
- An automated cryptographic secret generator is provided:
  ```bash
  npm run generate:secrets        # Dry-run: inspect generated 256-bit keys
  npm run generate:secrets -- --apply # Automatically writes to .env
  ```

---

## 6. Production Security Checklist

- [x] Run `npm run validate:env` (or `node scripts/validate-env.js`) to verify all production keys and secrets.
- [x] Rotate secrets with `npm run generate:secrets -- --apply` (generates high-entropy 256-bit crypto strings).
- [x] Fail-fast secret validator enforces 256-bit secrets on startup in API Gateway and Auth Service.
- [x] Enforce HTTPS termination via Nginx (`deploy/nginx/stockpilot.conf`) with modern TLSv1.2/1.3 and 2-year HSTS headers.
- [ ] Ensure database root password is unique and not committed to git repository.
- [ ] Rotate demo passwords (`password123`) before connecting to public networks.
