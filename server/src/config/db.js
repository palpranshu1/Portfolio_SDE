
const mongoose = require('mongoose');
const logger = require('../utils/logger');

const LOCAL_FALLBACK_URI =
  'mongodb://127.0.0.1:27017/pranshu_portfolio';

const connectDB = async () => {
  // Reuse existing connection
  if (mongoose.connection.readyState === 1) {
    logger.info(
      `[Database] Already connected to ${mongoose.connection.host}`
    );
    return mongoose.connection;
  }

  let mongoURI = process.env.MONGODB_URI || LOCAL_FALLBACK_URI;

  // Check for placeholder password
  if (
    mongoURI.includes('<db_password>') ||
    mongoURI.includes('<password>')
  ) {
    logger.warn(
      '[Database] MONGODB_URI contains placeholder. Falling back to local MongoDB.'
    );
    mongoURI = LOCAL_FALLBACK_URI;
  }

  const isRemote =
    mongoURI.startsWith('mongodb+srv://') ||
    !mongoURI.includes('127.0.0.1');

  try {
    logger.info(
      `[Database] Connecting to ${isRemote ? 'MongoDB Atlas' : 'Local MongoDB'}...`
    );

    const conn = await mongoose.connect(mongoURI, {
      serverSelectionTimeoutMS: 15000,
      connectTimeoutMS: 15000,
    });

    logger.info(
      `[Database] Connected successfully: ${conn.connection.host}`
    );

    return conn;
  } catch (error) {
    logger.error(
      `[Database Error] Connection failed: ${error.message}`
    );

    console.error('[Database Error]', error.name);
    console.error('Message:', error.message);

    if (error.reason?.servers) {
      for (const [address, server] of error.reason.servers) {
        console.error('Server:', address);
        console.error('Server Type:', server.type);
        console.error(
          'Server Error:',
          server.error?.message || 'No detailed server error'
        );
      }
    }

    // Attempt local fallback if remote connection fails
    if (isRemote) {
      logger.warn(
        '[Database] Remote connection failed. Attempting local MongoDB fallback...'
      );

      try {
        const localConn = await mongoose.connect(LOCAL_FALLBACK_URI, {
          serverSelectionTimeoutMS: 5000,
          connectTimeoutMS: 5000,
        });

        logger.info(
          `[Database] Connected successfully to local fallback: ${localConn.connection.host}`
        );

        return localConn;
      } catch (localError) {
        logger.error(
          `[Database Error] Local fallback also failed: ${localError.message}`
        );
      }
    }

    throw error;
  }
};

module.exports = connectDB;
