import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { account, db, session, user, verification } from "@/db";
import { resolveTrustedOrigins } from "@/lib/origin-guard";
import { revokeOtherUserSessions } from "@/lib/session-revocation";

const baseURL = process.env.BETTER_AUTH_URL || "http://localhost:3000";
const trustedOrigins = resolveTrustedOrigins(baseURL);
const MIN_AUTH_SECRET_LENGTH = 32;

export function isProductionAuthSecretValid(
  env: Record<string, string | undefined> = process.env,
): boolean {
  if (env.NODE_ENV !== "production") return true;
  const secret = (env.BETTER_AUTH_SECRET ?? "").trim();
  return secret.length >= MIN_AUTH_SECRET_LENGTH;
}

export const auth = betterAuth({
  baseURL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "sqlite",
    schema: {
      user,
      session,
      account,
      verification,
    },
  }),
  emailAndPassword: {
    enabled: true,
    // Akun lama minimal 8 karakter tetap bisa login; pendaftaran baru
    // ditegakkan minimal 10 karakter (huruf + angka) di route auth & AuthForm.
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },
  trustedOrigins,
  databaseHooks: {
    session: {
      create: {
        after: async (createdSession) => {
          await revokeOtherUserSessions(
            createdSession.userId,
            createdSession.id,
          );
        },
      },
    },
  },
  plugins: [nextCookies()],
});

export type AuthSession = typeof auth.$Infer.Session;
