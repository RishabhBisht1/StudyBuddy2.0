/**
 * @file lib/db.ts
 * @description Exports a singleton MongoClient instance cached on globalThis for the Auth.js MongoDBAdapter.
 * @usedBy auth.ts
 */
//Prevents Next.js from opening a brand-new database connection pool on every file save so that MongoDB does not hit its connection limit and crash.


import { MongoClient, ServerApiVersion } from "mongodb";

if (!process.env.MONGODB_URI) {
  throw new Error('Missing environment variable: "MONGODB_URI"');
}

const uri = process.env.MONGODB_URI;

// /configuration object passed into new MongoClient(uri, options)
const options = {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
};

// TypeScript-only instruction
declare global {
  var _mongoClient: MongoClient | undefined;
}

// globalThis (Node.js's global object that survives Next.js hot reloads)
const client = globalThis._mongoClient ?? new MongoClient(uri, options);


if (process.env.NODE_ENV !== "production") {
  globalThis._mongoClient = client;
}

export default client;