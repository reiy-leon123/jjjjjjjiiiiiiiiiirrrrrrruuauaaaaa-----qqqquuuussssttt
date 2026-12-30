import { and, eq, ne } from "drizzle-orm";
import { db, session } from "@/db";

type SessionDeleteDb = Pick<typeof db, "delete">;

/**
 * Mencabut seluruh sesi lama milik user selain sesi yang baru dibuat
 * agar satu akun hanya memiliki satu sesi aktif lintas perangkat.
 */
export async function revokeOtherUserSessions(
  userId: string,
  keepSessionId: string,
  database: SessionDeleteDb = db,
): Promise<void> {
  if (!userId || !keepSessionId) return;
  await database
    .delete(session)
    .where(and(eq(session.userId, userId), ne(session.id, keepSessionId)));
}
