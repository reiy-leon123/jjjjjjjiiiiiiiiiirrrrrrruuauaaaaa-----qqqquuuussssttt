export const DEFAULT_EMAIL_FROM = "Aruji Quest <noreply@aruji-quest.web.id>";

export interface GoogleOAuthConfig {
  enabled: boolean;
  clientId: string | null;
  clientSecret: string | null;
}

export type EmailResetMode = "resend" | "console" | "disabled";

export interface EmailResetConfig {
  enabled: boolean;
  mode: EmailResetMode;
  apiKey: string | null;
  from: string;
  misconfigured: boolean;
}

export interface AuthPublicCapabilities {
  googleEnabled: boolean;
  passwordResetEnabled: boolean;
}

function isTruthyFlag(value: string | undefined): boolean {
  const normalized = (value ?? "").trim().toLowerCase();
  return normalized === "1" || normalized === "true";
}

export function getGoogleOAuthConfig(
  env: Record<string, string | undefined> = process.env,
): GoogleOAuthConfig {
  const clientId = (env.GOOGLE_CLIENT_ID ?? "").trim();
  const clientSecret = (env.GOOGLE_CLIENT_SECRET ?? "").trim();

  if (clientId.length === 0 || clientSecret.length === 0) {
    return {
      enabled: false,
      clientId: null,
      clientSecret: null,
    };
  }

  return {
    enabled: true,
    clientId,
    clientSecret,
  };
}

export function getEmailResetConfig(
  env: Record<string, string | undefined> = process.env,
): EmailResetConfig {
  const apiKey = (env.RESEND_API_KEY ?? "").trim();
  const from = (env.EMAIL_FROM ?? "").trim() || DEFAULT_EMAIL_FROM;
  const required = isTruthyFlag(env.EMAIL_RESET_REQUIRED);

  if (apiKey.length > 0) {
    return {
      enabled: true,
      mode: "resend",
      apiKey,
      from,
      misconfigured: false,
    };
  }

  if (env.NODE_ENV !== "production" && !required) {
    return {
      enabled: true,
      mode: "console",
      apiKey: null,
      from,
      misconfigured: false,
    };
  }

  if (required) {
    return {
      enabled: false,
      mode: "disabled",
      apiKey: null,
      from,
      misconfigured: true,
    };
  }

  return {
    enabled: false,
    mode: "disabled",
    apiKey: null,
    from,
    misconfigured: false,
  };
}

export function getAuthPublicCapabilities(
  env: Record<string, string | undefined> = process.env,
): AuthPublicCapabilities {
  return {
    googleEnabled: getGoogleOAuthConfig(env).enabled,
    passwordResetEnabled: getEmailResetConfig(env).enabled,
  };
}
