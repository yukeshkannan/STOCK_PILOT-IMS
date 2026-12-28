# StockPilot — Production Deployment & DevOps Guide

## 1. Production Architecture Overview

In production, client traffic terminates at an **Nginx Reverse Proxy with SSL (HTTPS)** which routes API traffic to the **API Gateway** and static frontend assets to a dedicated static server or CDN.

```mermaid
graph TD
    Internet[Public Internet HTTPS 443] --> Nginx[Nginx Ingress / SSL Reverse Proxy]
    
    subgraph "Internal Docker Bridge Network: stockpilot-network"
        Nginx -->|Proxy /api/*| GW[API Gateway :5000]
        Nginx -->|Proxy /*| Front[React Frontend Web App :3000]
        
        GW --> Auth[auth-service :5001]
        GW --> Tenant[tenant-service :5002]
        GW --> Product[product-service :5003]
        GW --> Inv[inventory-service :5004]
        GW --> Warehouse[warehouse-service :5005]
        GW --> Purchase[purchase-service :5006]
        GW --> Sales[sales-service :5007]
        GW --> Finance[finance-service :5008]
        GW --> Notif[notification-service :5009]
        GW --> AI[ai-service :5010]

        Auth & Tenant & Product & Inv & Warehouse & Purchase & Sales & Finance & Notif --> MySQL[(MySQL 8.0 :3306)]
        Inv & Purchase & Sales & Notif --> RabbitMQ[(RabbitMQ :5672)]
        GW & Inv --> Redis[(Redis Cache :6379)]
    end
```

---

## 2. Docker Compose Production Deployment

The project contains a production-tuned configuration: `docker-compose.prod.yml`.

### Step 1: Clone & Configure Production Environment
```bash
cp .env.example .env.production
```
Make sure to replace secrets:
- Generate a strong `JWT_SECRET` (e.g. `openssl rand -hex 32`)
- Set a complex `MYSQL_ROOT_PASSWORD`
- Set secure credentials for `SUPERADMIN_PASSWORD`
- Provide `BREVO_API_KEY` for transactional email delivery

Run pre-flight configuration validation:
```bash
npm run validate:env
```

### Step 2: Build & Start All Containers
```bash
docker-compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```
> [!NOTE]
> Microservices feature built-in auto-retry loops (`waitForMysqlConnection`) during cold-starts to wait gracefully while MySQL initializes.

### Step 3: Configure Ingress Reverse Proxy & HTTPS Enforcement
The production Nginx template (`deploy/nginx/stockpilot.conf`) automatically enforces HTTPS termination, passes ACME challenge tokens for Certbot, redirects all plain HTTP (Port 80) traffic to HTTPS (Port 443) via `301 Moved Permanently`, and adds high-security headers including a 2-year `Strict-Transport-Security` (HSTS):
```bash
sudo cp deploy/nginx/stockpilot.conf /etc/nginx/sites-available/stockpilot
sudo ln -s /etc/nginx/sites-available/stockpilot /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d yourdomain.com
```

### Step 4: Verify Container Health
```bash
docker-compose -f docker-compose.prod.yml ps
```

---

## 3. Dynamic Database Connection Pools

To prevent database bottlenecking during flash sales or heavy inventory adjustments, connection pools are profiled dynamically per microservice (`services/common/src/db/connection.js`):

| Service Tier | Databases | Max Pool | Min Pool | Idle Timeout |
| :--- | :--- | :---: | :---: | :---: |
| **High Concurrency** | `stockpilot_sales`, `stockpilot_inventory` | **20** | **5** | 10,000 ms |
| **Core Admin & Catalog** | `stockpilot_auth`, `stockpilot_tenants`, `stockpilot_products`, `stockpilot_purchases` | **12** | **2** | 10,000 ms |
| **Auxiliary & Read-Light**| `stockpilot_warehouse`, `stockpilot_finance`, `stockpilot_notifications`, `stockpilot_ai` | **8** | **1** | 10,000 ms |

> [!TIP]
> You can globally override pool limits in any service container by providing `DB_POOL_MAX` and `DB_POOL_MIN` environment variables.

---

## 4. Environment Variables Reference

| Variable | Description | Sample Production Value |
| :--- | :--- | :--- |
| `NODE_ENV` | Runtime environment | `production` |
| `PORT` | API Gateway Port | `5000` |
| `JWT_SECRET` | Primary JWT signing secret (256-bit) | `3f9a7c8... (64 hex characters)` |
| `JWT_REFRESH_SECRET`| Refresh token signing secret (256-bit) | `8e2b1d0... (64 hex characters)` |
| `INTERNAL_GATEWAY_SECRET` | Shared secret between API Gateway and microservices | `9c4e1a2... (64 hex characters)` |
| `DB_HOST` | MySQL hostname | `mysql` (Docker container name) or AWS RDS endpoint |
| `DB_PORT` | MySQL port | `3306` |
| `DB_USER` | MySQL username | `root` or dedicated app user |
| `DB_ROOT_PASSWORD` / `DB_PASSWORD` | Strong MySQL passwords (required in prod) | *[Strong Secret]* |
| `RABBITMQ_USER` / `RABBITMQ_PASS` | Dedicated RabbitMQ credentials (no `guest:guest` in prod) | *[Strong Secret]* |
| `REDIS_PASSWORD` | Redis `--requirepass` auth secret | *[Strong Secret]* |
| `VITE_RAZORPAY_KEY_ID` | Frontend Razorpay publishable key ID (Vercel env) | `rzp_test_...` / `rzp_live_...` |
| `VITE_DEMO_MODE` | Force frontend Sandbox Mode (`true` skips `/health` probe) | `false` or `true` |
| `DB_POOL_MAX` | Global override for DB connection pool max | `25` (optional) |
| `DB_POOL_MIN` | Global override for DB connection pool min | `5` (optional) |
| `RABBITMQ_URL` | AMQP connection string | `amqp://user:pass@rabbitmq:5672` or CloudAMQP URI |
| `REDIS_URL` | Redis connection string | `redis://redis:6379` |
| `CORS_ORIGIN` | Allowed web origins | `https://app.stockpilot.io` |
| `BREVO_API_KEY` | Brevo REST API Key | `xkeysib-...` |
| `BREVO_SENDER_EMAIL` | Brevo verified sender email | `orders@stockpilot.io` |
| `BREVO_SENDER_NAME` | Brevo verified sender name | `StockPilot Orders` |

---

## 5. Health Checks & Monitoring

The API Gateway provides a consolidated health check endpoint:
```http
GET http://localhost:5000/health
```

### Response Example:
```json
{
  "status": "UP",
  "service": "API Gateway",
  "timestamp": "2026-10-13T10:15:00.000Z",
  "services": {
    "auth": "http://auth-service:5001",
    "tenant": "http://tenant-service:5002",
    "product": "http://product-service:5003",
    "inventory": "http://inventory-service:5004",
    "warehouse": "http://warehouse-service:5005",
    "purchase": "http://purchase-service:5006",
    "sales": "http://sales-service:5007",
    "finance": "http://finance-service:5008",
    "notifications": "http://notification-service:5009",
    "ai": "http://ai-service:5010"
  }
}
```

---

## 5. Zero-Downtime Update Routine
When rolling out new microservice updates:
```bash
# 1. Pull latest git code
git pull origin main

# 2. Rebuild and restart only the updated service container
docker-compose -f docker-compose.prod.yml up -d --no-deps --build inventory-service

# 3. Clean up dangling images
docker image prune -f
```

---

## 6. AWS EC2 Dynamic DNS & Free Let's Encrypt SSL

For EC2 instances running with dynamic IPs:
1. **DuckDNS Setup**:
   ```bash
   sudo bash scripts/setup-duckdns.sh stockpilot-ims <DUCKDNS_TOKEN>
   ```
2. **Free Let's Encrypt HTTPS (Port 443 SSL)**:
   Ensure AWS EC2 Security Group allows Inbound Port 443 (HTTPS) & Port 80 (HTTP). Then execute:
   ```bash
   sudo bash scripts/setup-ssl.sh stockpilot-ims.duckdns.org <YOUR_EMAIL>
   ```

---

## 7. Vercel Frontend Deployment (Optional Jamstack Separation)

To host the React SPA frontend on Vercel while running microservices on AWS EC2:
1. Connect the GitHub repository in the Vercel dashboard.
2. Select Root Directory: `frontend`.
3. Set Framework Preset: `Vite`.
4. `frontend/vercel.json` provides an Edge proxy rewrite to prevent browser Mixed Content (HTTPS -> HTTP) blocks:
   ```json
   {
     "rewrites": [
       { "source": "/api/:path*", "destination": "http://stockpilot-ims.duckdns.org/api/:path*" },
       { "source": "/health", "destination": "http://stockpilot-ims.duckdns.org/health" },
       { "source": "/(.*)", "destination": "/index.html" }
     ]
   }
   ```

### Optional: Interactive Sandbox Mode (AWS Offline Fallback)
When the AWS EC2 backend is stopped (for example, to avoid idle cloud costs on a portfolio deployment), the frontend remains fully interactive using a local `localStorage`-backed Axios adapter (`frontend/src/demo/`):
- **Auto-Fallback (Default)**: On load, the app sends a `2.5s` health check to `/health` (cached for 5 minutes in `sessionStorage`). If the backend is unreachable, returns `502`/`503`/`504`, or times out, API traffic automatically routes to realistic local sample data (`Kaveri Retail Group`, company code `KAVERI`).
- **Explicit Demo Mode (Zero Network Delay)**: Set `VITE_DEMO_MODE=true` in the Vercel project environment variables and redeploy. The app skips `/health` probes and loads instantaneously in Sandbox Mode with zero failed network requests.
- **Returning to Live Backend**: Unset `VITE_DEMO_MODE` (or set it to `false`), start the EC2 server, and click **Retry server** in the top sandbox bar.

