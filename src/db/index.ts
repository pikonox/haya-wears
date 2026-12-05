import "server-only";
import { MongoClient, type Db } from "mongodb";
import { collections, nextId as reserveId, type Collections, type Sequence } from "./collections";

/**
 * One MongoDB client per server process. MONGODB_URI is a MongoDB Atlas
 * connection string in production, or mongodb://127.0.0.1:27017/lamsa locally.
 * The database name comes from the URI.
 */
const globalForDb = globalThis as unknown as { __mongoConnection?: { uri: string; client: MongoClient } };

function client(): MongoClient {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is missing. Add your MongoDB connection string to .env.local.");

  const current = globalForDb.__mongoConnection;
  if (current?.uri === uri) return current.client;
  // The connection string changed (edited .env.local while the dev server runs): retire the old client.
  current?.client.close().catch(() => {});

  const created = new MongoClient(uri, { maxPoolSize: 10, serverSelectionTimeoutMS: 8000 });
  globalForDb.__mongoConnection = { uri, client: created };
  // If the very first connection fails, the driver leaves this client unusable
  // and every later query says "Topology is closed". Drop it instead, so the
  // next request tries again and shows the real reason.
  created.connect().catch((error: unknown) => {
    if (globalForDb.__mongoConnection?.client === created) globalForDb.__mongoConnection = undefined;
    console.error("MongoDB connection failed:", error instanceof Error ? error.message : error);
  });
  return created;
}

export function database(): Db {
  return client().db();
}

/** Typed collections: `db().products.findOne(...)`. */
export function db(): Collections {
  return collections(database());
}

export function nextId(sequence: Sequence, count = 1): Promise<number> {
  return reserveId(database(), sequence, count);
}

export { escapeRegex, withId, type Doc } from "./collections";
