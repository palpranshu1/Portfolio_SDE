require('dotenv').config();
const app = require('./app');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const AdminUser = require('./models/AdminUser');
const seedAdminUser = require('./utils/seedAdmin');
const logger = require('./utils/logger');

const PORT = process.env.PORT || 5000;

// Initialize Database & Seed
const initDatabase = async (retries = 5, delayMs = 5000) => {
  try {
    await connectDB();
    const adminCount = await AdminUser.countDocuments();
    if (adminCount === 0) {
      logger.info('No admin user found. Auto-seeding initial administrator account...');
      await seedAdminUser();
    }
  } catch (error) {
    logger.warn(`Database connection deferred: ${error.message}`);
    if (retries > 0) {
      logger.info(`Retrying database connection in ${delayMs / 1000}s (${retries} attempts left)...`);
      setTimeout(() => initDatabase(retries - 1, delayMs), delayMs);
    } else {
      logger.error('Exhausted initial database connection retries. Server running in degraded mode.');
    }
  }
};

const startServer = () => {
  // 1. Start Express HTTP Server First (Guarantee endpoint availability)
  const server = app.listen(PORT, '0.0.0.0', () => {
    logger.info(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
    logger.info(`Health check available at http://localhost:${PORT}/api/health`);
  });

  // 2. Connect to Database asynchronously without blocking server port
  initDatabase();

  // 3. Graceful Shutdown Handlers
  const shutdown = (signal) => {
    logger.info(`${signal} received. Closing HTTP server gracefully...`);
    server.close(async () => {
      logger.info('HTTP server closed.');
      if (mongoose.connection.readyState === 1) {
        await mongoose.connection.close(false);
        logger.info('MongoDB connection closed.');
      }
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
};

startServer();
