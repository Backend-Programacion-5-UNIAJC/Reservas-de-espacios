require('dotenv').config({ quiet: true });

const databaseUrl =
  process.env.DATABASE_URL_TEST
  || 'postgresql://academia:academia123@localhost:5433/academia_db_test';

if (!new URL(databaseUrl).pathname.endsWith('_test')) {
  throw new Error('DATABASE_URL_TEST debe apuntar a una base que termine en _test');
}

process.env.DATABASE_URL_TEST = databaseUrl;
process.env.DATABASE_URL = databaseUrl;
process.env.JWT_SECRET = 'test-secret-only-not-for-production';
process.env.CORS_ORIGIN = 'http://localhost:5500';
process.env.NODE_ENV = 'test';
