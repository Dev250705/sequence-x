import { MongoClient, type Db } from "mongodb";

const globalForMongo = globalThis as unknown as {
  __sxMongoClientPromise?: Promise<MongoClient>;
  __sxMongoIndexesReady?: boolean;
};

export function isMongoConfigured(): boolean {
  return Boolean(process.env.MONGODB_URI && process.env.MONGODB_URI.trim().length > 0);
}

/**
 * Returns the cached MongoDB database handle for serverless/Node reuse.
 * Returns null if MONGODB_URI is not configured yet (allows safe local fallback).
 */
export async function getMongoDb(): Promise<Db | null> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) return null;

  if (!globalForMongo.__sxMongoClientPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
    });
    globalForMongo.__sxMongoClientPromise = client.connect().catch((err) => {
      // Clear cached promise so subsequent requests can retry
      globalForMongo.__sxMongoClientPromise = undefined;
      throw err;
    });
  }

  const client = await globalForMongo.__sxMongoClientPromise;
  const dbName = process.env.MONGODB_DB?.trim() || "sequencex";
  const db = client.db(dbName);

  if (!globalForMongo.__sxMongoIndexesReady) {
    globalForMongo.__sxMongoIndexesReady = true;
    await Promise.all([
      db.collection("users").createIndex({ id: 1 }, { unique: true }),
      db.collection("users").createIndex({ email: 1 }, { unique: true }),
      db.collection("users").createIndex({ googleSub: 1 }, { unique: true, sparse: true }),
      db.collection("rooms").createIndex({ roomCode: 1 }, { unique: true }),
      db.collection("rooms").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    ]).catch((err) => {
      globalForMongo.__sxMongoIndexesReady = false;
      console.error("MongoDB index setup warning:", err);
    });
  }

  return db;
}
