import { describe, expect, it } from "bun:test";
import { createClient } from "@libsql/client";
import { asc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "@/db/schema";
import { revokeOtherUserSessions } from "./session-revocation";

describe("revokeOtherUserSessions", () => {
  it("menghapus semua sesi lama user yang sama dan mempertahankan sesi terbaru serta user lain", async () => {
    const client = createClient({ url: ":memory:" });
    await client.execute(`
      CREATE TABLE user (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        email_verified INTEGER NOT NULL DEFAULT 0,
        image TEXT,
        created_at INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL DEFAULT 0
      )
    `);
    await client.execute(`
      CREATE TABLE session (
        id TEXT PRIMARY KEY,
        expires_at INTEGER NOT NULL,
        token TEXT NOT NULL UNIQUE,
        created_at INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL DEFAULT 0,
        ip_address TEXT,
        user_agent TEXT,
        user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE
      )
    `);

    const testDb = drizzle(client, { schema });
    const now = new Date();
    const expiresAt = new Date(Date.now() + 86_400_000);

    await testDb.insert(schema.user).values([
      {
        id: "user-a",
        name: "User A",
        email: "a@example.com",
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "user-b",
        name: "User B",
        email: "b@example.com",
        createdAt: now,
        updatedAt: now,
      },
    ]);

    await testDb.insert(schema.session).values([
      { id: "s1", token: "t1", userId: "user-a", expiresAt },
      { id: "s2", token: "t2", userId: "user-a", expiresAt },
      { id: "s3", token: "t3", userId: "user-a", expiresAt },
      { id: "sb1", token: "tb1", userId: "user-b", expiresAt },
    ]);

    await revokeOtherUserSessions("user-a", "s3", testDb);

    const remaining = await testDb
      .select({ id: schema.session.id, userId: schema.session.userId })
      .from(schema.session)
      .orderBy(asc(schema.session.id));

    expect(remaining).toEqual([
      { id: "s3", userId: "user-a" },
      { id: "sb1", userId: "user-b" },
    ]);

    client.close();
  });
});
