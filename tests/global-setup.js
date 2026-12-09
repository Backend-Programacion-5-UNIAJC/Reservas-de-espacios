const { execSync } = require('node:child_process');
const { Client } = require('pg');

module.exports = async () => {
  require('./setup-env');
  const testUrl = new URL(process.env.DATABASE_URL_TEST);
  const databaseName = testUrl.pathname.slice(1);
  if (!/^[a-zA-Z0-9_]+$/.test(databaseName)) {
    throw new Error('El nombre de DATABASE_URL_TEST solo puede contener letras, números y guion bajo');
  }

  const adminUrl = new URL(testUrl);
  adminUrl.pathname = '/postgres';
  const client = new Client({ connectionString: adminUrl.toString() });
  try {
    await client.connect();
    const result = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [databaseName]);
    if (result.rowCount === 0) {
      await client.query(`CREATE DATABASE "${databaseName}"`);
    }
  } finally {
    await client.end();
  }

  process.env.DATABASE_URL = testUrl.toString();
  execSync('npx prisma migrate deploy', { stdio: 'inherit', env: process.env });
};
