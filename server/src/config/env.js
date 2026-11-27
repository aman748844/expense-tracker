const dotenv = require('dotenv');

dotenv.config();

const parseAllowedOrigins = (raw) => {
  if (!raw) return ['http://localhost:5173'];
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || '',
  jwtSecret: process.env.JWT_SECRET || (process.env.NODE_ENV === 'test' ? 'test-jwt-secret-key-at-least-32-chars' : ''),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  allowedOrigins: parseAllowedOrigins(process.env.CLIENT_ORIGIN),
};

if (env.nodeEnv !== 'test') {
  if (!env.jwtSecret) {
    throw new Error('JWT_SECRET environment variable is required.');
  }
  if (!env.mongoUri) {
    throw new Error('MONGO_URI environment variable is required.');
  }
}

module.exports = env;

