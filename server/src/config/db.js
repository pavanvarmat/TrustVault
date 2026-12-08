import mongoose from 'mongoose';

let gridFsBucket = null;

/**
 * Connect to MongoDB and initialize the GridFS bucket for private document storage.
 */
export async function connectDatabase(mongoUri) {
  if (!mongoUri) {
    throw new Error('MONGODB_URI environment variable is required.');
  }

  await mongoose.connect(mongoUri);
  gridFsBucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
    bucketName: 'vaultFiles',
  });
  return mongoose.connection;
}

/**
 * Return the active GridFS bucket, lazily initializing if mongoose is already connected.
 */
export function getGridFsBucket() {
  if (!gridFsBucket) {
    if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
      throw new Error('Database connection is not ready for GridFS access.');
    }
    gridFsBucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
      bucketName: 'vaultFiles',
    });
  }
  return gridFsBucket;
}

export async function disconnectDatabase() {
  gridFsBucket = null;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
