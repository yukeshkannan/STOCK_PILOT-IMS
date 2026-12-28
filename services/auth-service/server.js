const path = require('path');
const assignedPort = process.env.PORT;
require('dotenv').config({ path: path.resolve(__dirname, '../../.env'), override: false });
const bcrypt = require('bcryptjs');
const app = require('./src/app');
const { sequelize, User } = require('./src/models');
const { initDatabase, eventBus, validateProductionSecrets } = require('@stockpilot/common');

if (typeof validateProductionSecrets === 'function') {
  validateProductionSecrets();
}

const PORT = (assignedPort && String(assignedPort) !== "5000") ? assignedPort : (process.env.PORT && String(process.env.PORT) !== "5000" ? process.env.PORT : 5001);

async function ensureSuperAdmin() {
  try {
    const email = (process.env.SUPERADMIN_EMAIL || 'superadmin@stockpilot.io').toLowerCase().trim();
    const password = process.env.SUPERADMIN_PASSWORD;
    const firstName = process.env.SUPERADMIN_FIRST_NAME || 'Super';
    const lastName = process.env.SUPERADMIN_LAST_NAME || 'Admin';

    if (!password) {
      console.warn('⚠️ SUPERADMIN_PASSWORD is not set; skipping automatic Super Admin provisioning.');
      return;
    }

    let superAdmin = await User.findOne({
      where: {
        email,
        is_super_admin: true
      }
    });

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    if (!superAdmin) {
      superAdmin = await User.findOne({ where: { email } });
      if (superAdmin) {
        await superAdmin.update({
          is_super_admin: true,
          role_name: 'SUPER_ADMIN',
          password: hashedPassword
        });
        console.log(`👑 Super Admin permissions updated for: ${email}`);
      } else {
        await User.create({
          tenant_id: null,
          company_code: 'PLATFORM',
          first_name: firstName,
          last_name: lastName,
          email,
          password: hashedPassword,
          role_name: 'SUPER_ADMIN',
          is_super_admin: true,
          status: 'ACTIVE'
        });
        console.log(`👑 Super Admin automatically provisioned from ENV: ${email}`);
      }
    } else {
      await superAdmin.update({
        password: hashedPassword,
        first_name: firstName,
        last_name: lastName
      });
      console.log(`👑 Super Admin verified & active from ENV: ${email}`);
    }
  } catch (error) {
    console.error('Failed to auto-provision Super Admin from ENV:', error.message);
  }
}

async function startServer() {
  try {
    await initDatabase(sequelize, process.env.DB_NAME || 'auth_db');
    await eventBus.connect();
    await ensureSuperAdmin();

    app.listen(PORT, () => {
      console.log(`🔐 Auth Service running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start Auth Service:', error);
    process.exit(1);
  }
}

startServer();

