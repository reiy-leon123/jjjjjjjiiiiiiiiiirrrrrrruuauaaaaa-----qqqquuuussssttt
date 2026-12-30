import { eq } from "drizzle-orm";
import { account, db, user } from "@/db";
import { noStoreJson, toApiErrorResponse } from "@/lib/api-response";
import { getGoogleOAuthConfig } from "@/lib/auth-features";
import { requireSession } from "@/lib/auth-guard";

export async function GET(request: Request) {
  const authResult = await requireSession(request);
  if (!authResult.ok) return authResult.response;

  try {
    const [accountRows, freshUserRows] = await Promise.all([
      db
        .select({
          id: account.id,
          providerId: account.providerId,
          password: account.password,
        })
        .from(account)
        .where(eq(account.userId, authResult.user.id))
        .limit(20),
      db
        .select({
          emailVerified: user.emailVerified,
        })
        .from(user)
        .where(eq(user.id, authResult.user.id))
        .limit(1),
    ]);

    const hasPassword = accountRows.some(
      (row) => row.providerId === "credential" && Boolean(row.password),
    );
    const linkedAccounts = accountRows
      .filter((row) => row.providerId !== "credential")
      .map((row) => ({
        id: row.id,
        providerId: row.providerId,
      }));
    const linkedProviders = linkedAccounts.map((item) => item.providerId);
    const freshUser = freshUserRows[0];

    return noStoreJson({
      email: authResult.user.email,
      emailVerified: freshUser?.emailVerified ?? authResult.user.emailVerified,
      hasPassword,
      linkedProviders,
      linkedAccounts,
      googleEnabled: getGoogleOAuthConfig().enabled,
    });
  } catch (error) {
    return toApiErrorResponse(error);
  }
}
