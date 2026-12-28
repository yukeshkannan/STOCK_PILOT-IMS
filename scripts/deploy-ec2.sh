#!/bin/bash
# StockPilot IMS - Automated AWS EC2 Server Setup Script
set -e

echo "=========================================="
echo "🚀 StockPilot IMS - Server Setup & Launch"
echo "=========================================="

# 1. Update system
echo "📦 Updating system packages..."
sudo apt-get update && sudo apt-get upgrade -y

# 2. Install Docker & Docker Compose
echo "🐳 Installing Docker & Docker Compose..."
sudo apt-get install -y ca-certificates curl gnupg lsb-release git

sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg

echo \
  "deb [arch="$(dpkg --print-architecture)" signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
  "$(. /etc/os-release && echo "$VERSION_CODENAME")" stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

sudo usermod -aG docker $USER

# 3. Create .env with cryptographically generated secrets if not exists
if [ ! -f .env ]; then
  echo "⚙️ Generating production .env file with random secrets..."
  DB_ROOT_PW="$(openssl rand -hex 16)"
  RMQ_PW="$(openssl rand -hex 16)"
  REDIS_PW="$(openssl rand -hex 16)"
  ADMIN_PW="$(openssl rand -base64 18 | tr -d '/+=')"
  cat <<EOT > .env
PORT=5000
NODE_ENV=production
DB_ROOT_PASSWORD=${DB_ROOT_PW}
DB_PASSWORD=${DB_ROOT_PW}
RABBITMQ_USER=stockpilot_mq
RABBITMQ_PASS=${RMQ_PW}
REDIS_PASSWORD=${REDIS_PW}
JWT_SECRET=$(openssl rand -hex 32)
JWT_REFRESH_SECRET=$(openssl rand -hex 32)
INTERNAL_GATEWAY_SECRET=$(openssl rand -hex 32)

# Super Admin Credentials (Rotate after first login)
SUPERADMIN_EMAIL=superadmin@stockpilot.io
SUPERADMIN_PASSWORD=${ADMIN_PW}
SUPERADMIN_FIRST_NAME=Super
SUPERADMIN_LAST_NAME=Admin
EOT
  chmod 600 .env
  echo "  ✓ Generated .env (chmod 600). Save SUPERADMIN_PASSWORD from .env securely."
fi

# 4. Build and run backend microservices
echo "🚀 Starting StockPilot Backend Microservices with Docker..."
sudo docker compose -f docker-compose.prod.yml up -d --build

echo "=========================================="
echo "✅ StockPilot Backend is running successfully!"
echo "📡 Test API Gateway Health: curl http://localhost:5000/health"
echo "=========================================="
