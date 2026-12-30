import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import { account, db, session, user, verification } from "@/db";
import { getGoogleOAuthConfig } from "@/lib/auth-features";
import { sendPasswordResetEmail } from "@/lib/email";
import { resolveTrustedOrigins } from "@/lib/origin-guard";
import { revokeOtherUserSessions } from "@/lib/session-revocation";

const baseURL = process.env.BETTER_AUTH_URL || "http://localhost:3000";
const trustedOrigins = resolveTrustedOrigins(baseURL);
const MIN_AUTH_SECRET_LENGTH = 32;
const PASSWORD_RESET_TTL_SECONDS = 30 * 60;
const googleOAuth = getGoogleOAuthConfig();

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
    resetPasswordTokenExpiresIn: PASSWORD_RESET_TTL_SECONDS,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user: resetUser, url }) => {
      await sendPasswordResetEmail({
        to: resetUser.email,
        name: resetUser.name,
        resetUrl: url,
        expiresMinutes: Math.round(PASSWORD_RESET_TTL_SECONDS / 60),
      });
    },
    onPasswordReset: async ({ user: resetUser }) => {
      await db
        .update(user)
        .set({ emailVerified: true, updatedAt: new Date() })
        .where(eq(user.id, resetUser.id));
    },
  },
  ...(googleOAuth.enabled && googleOAuth.clientId && googleOAuth.clientSecret
    ? {
        socialProviders: {
          google: {
            clientId: googleOAuth.clientId,
            clientSecret: googleOAuth.clientSecret,
            prompt: "select_account" as const,
          },
        },
      }
    : {}),
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google"],
      allowDifferentEmails: false,
      requireLocalEmailVerified: true,
    },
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
