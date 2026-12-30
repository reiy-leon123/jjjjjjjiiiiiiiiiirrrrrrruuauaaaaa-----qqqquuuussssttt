import { type Client, createClient } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";

type GlobalDbState = {
  libsqlClient?: Client;
  drizzleDb?: LibSQLDatabase<typeof schema>;
  pragmaInitialized?: boolean;
};

const globalForDb = globalThis as unknown as GlobalDbState;

const databaseUrl = process.env.TURSO_DATABASE_URL || "file:./aruji-quest.db";
const authToken = process.env.TURSO_AUTH_TOKEN || undefined;

export const libsqlClient: Client =
  globalForDb.libsqlClient ??
  createClient(
    authToken ? { url: databaseUrl, authToken } : { url: databaseUrl },
  );

if (databaseUrl.startsWith("file:") && !globalForDb.pragmaInitialized) {
  globalForDb.pragmaInitialized = true;
  void (async () => {
    try {
      await libsqlClient.execute("PRAGMA foreign_keys = ON;");
      await libsqlClient.execute("PRAGMA journal_mode = WAL;");
      await libsqlClient.execute("PRAGMA busy_timeout = 5000;");
      await libsqlClient.execute("PRAGMA synchronous = NORMAL;");
    } catch {
      // Abaikan saat inisialisasi modul build-time jika berkas DB belum ada
    }
  })();
}

export const db: LibSQLDatabase<typeof schema> =
  globalForDb.drizzleDb ?? drizzle(libsqlClient, { schema });

if (process.env.NODE_ENV !== "production") {
  globalForDb.libsqlClient = libsqlClient;
  globalForDb.drizzleDb = db;
}

export * from "./schema";
