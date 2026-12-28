import { MongoClient } from "mongodb";

/**
 * Both BetterAuth (caresync-client) and this Express API MUST use the same
 * database name. Extract it from MONGODB_URI when present, otherwise default
 * to "caresync" (matching the client's lib/auth.ts).
 */
export function extractDbName(uri) {
  if (!uri) return "caresync";
  try {
    const withoutQuery = String(uri).split("?")[0];
    const schemeStripped = withoutQuery.includes("://")
      ? withoutQuery.slice(withoutQuery.indexOf("://") + 3)
      : withoutQuery;
    const afterCredentials = schemeStripped.includes("@")
      ? schemeStripped.slice(schemeStripped.lastIndexOf("@") + 1)
      : schemeStripped;
    const slashIndex = afterCredentials.indexOf("/");
    const name = slashIndex >= 0 ? afterCredentials.slice(slashIndex + 1) : "";
    return name ? decodeURIComponent(name) : "caresync";
  } catch {
    return "caresync";
  }
}

export const DB_NAME = extractDbName(process.env.MONGODB_URI);

const globalStore = globalThis;
if (!globalStore.__caresyncMongo) {
  globalStore.__caresyncMongo = { client: null, db: null, promise: null };
}
const cached = globalStore.__caresyncMongo;

export async function connectDB() {
  if (cached.db) return cached.db;
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not configured. Add it to the server .env file.");
  }
  if (!cached.promise) {
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 15000 });
    cached.client = client;
    cached.promise = client
      .connect()
      .then((connected) => {
        cached.db = connected.db(DB_NAME);
        return cached.db;
      })
      .catch((error) => {
        cached.promise = null;
        cached.client = null;
        throw error;
      });
  }
  return cached.promise;
}

export function getDB() {
  if (!cached.db) {
    throw new Error("Database is not connected yet. Call connectDB() first.");
  }
  return cached.db;
}

export async function closeDB() {
  if (cached.client) {
    await cached.client.close();
  }
  cached.client = null;
  cached.db = null;
  cached.promise = null;
}
