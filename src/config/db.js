const { Sequelize } = require('sequelize');
const pg = require('pg');

const rawDatabaseUrl = process.env.DATABASE_URL || '';

const isLocalhost =
  rawDatabaseUrl.includes('localhost') || rawDatabaseUrl.includes('127.0.0.1');

let connectionString = rawDatabaseUrl;
if (rawDatabaseUrl && !isLocalhost) {
  try {
    const parsedUrl = new URL(rawDatabaseUrl);
    // Hindari konflik sslmode query param pada driver pg dengan dialectOptions.ssl
    parsedUrl.searchParams.delete('sslmode');
    connectionString = parsedUrl.toString();
  } catch (err) {
    connectionString = rawDatabaseUrl;
  }
}

const sequelize = new Sequelize(connectionString, {
  dialect: 'postgres',
  dialectModule: pg,
  logging: false,
  dialectOptions: isLocalhost
    ? {}
    : {
        ssl: {
          require: true,
          rejectUnauthorized: false,
        },
      },
});

module.exports = sequelize;
