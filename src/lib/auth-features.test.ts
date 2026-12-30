import { describe, expect, test } from "bun:test";
import {
  DEFAULT_EMAIL_FROM,
  getAuthPublicCapabilities,
  getEmailResetConfig,
  getGoogleOAuthConfig,
} from "./auth-features";

describe("getGoogleOAuthConfig", () => {
  test("aktif hanya jika clientId dan clientSecret keduanya terisi", () => {
    expect(getGoogleOAuthConfig({})).toEqual({
      enabled: false,
      clientId: null,
      clientSecret: null,
    });
    expect(
      getGoogleOAuthConfig({ GOOGLE_CLIENT_ID: "only-client-id" }),
    ).toEqual({
      enabled: false,
      clientId: null,
      clientSecret: null,
    });
    expect(
      getGoogleOAuthConfig({ GOOGLE_CLIENT_SECRET: "only-secret" }),
    ).toEqual({
      enabled: false,
      clientId: null,
      clientSecret: null,
    });
    expect(
      getGoogleOAuthConfig({
        GOOGLE_CLIENT_ID: "  client-123  ",
        GOOGLE_CLIENT_SECRET: "  secret-456  ",
      }),
    ).toEqual({
      enabled: true,
      clientId: "client-123",
      clientSecret: "secret-456",
    });
  });
});

describe("getEmailResetConfig", () => {
  test("menggunakan mode resend saat RESEND_API_KEY tersedia", () => {
    expect(
      getEmailResetConfig({
        NODE_ENV: "production",
        RESEND_API_KEY: "re_test_key",
      }),
    ).toEqual({
      enabled: true,
      mode: "resend",
      apiKey: "re_test_key",
      from: DEFAULT_EMAIL_FROM,
      misconfigured: false,
    });

    expect(
      getEmailResetConfig({
        NODE_ENV: "development",
        RESEND_API_KEY: "re_dev_key",
        EMAIL_FROM: "Aruji <mail@aruji-quest.web.id>",
      }),
    ).toEqual({
      enabled: true,
      mode: "resend",
      apiKey: "re_dev_key",
      from: "Aruji <mail@aruji-quest.web.id>",
      misconfigured: false,
    });
  });

  test("menggunakan mode console di dev lokal saat RESEND_API_KEY kosong", () => {
    expect(getEmailResetConfig({ NODE_ENV: "development" })).toEqual({
      enabled: true,
      mode: "console",
      apiKey: null,
      from: DEFAULT_EMAIL_FROM,
      misconfigured: false,
    });
  });

  test("nonaktif bersih di produksi Standalone Offline tanpa key", () => {
    expect(getEmailResetConfig({ NODE_ENV: "production" })).toEqual({
      enabled: false,
      mode: "disabled",
      apiKey: null,
      from: DEFAULT_EMAIL_FROM,
      misconfigured: false,
    });
  });

  test("menandai misconfigured saat EMAIL_RESET_REQUIRED=1 tanpa key", () => {
    expect(
      getEmailResetConfig({
        NODE_ENV: "production",
        EMAIL_RESET_REQUIRED: "1",
      }),
    ).toEqual({
      enabled: false,
      mode: "disabled",
      apiKey: null,
      from: DEFAULT_EMAIL_FROM,
      misconfigured: true,
    });
    expect(
      getEmailResetConfig({
        NODE_ENV: "development",
        EMAIL_RESET_REQUIRED: "true",
      }),
    ).toEqual({
      enabled: false,
      mode: "disabled",
      apiKey: null,
      from: DEFAULT_EMAIL_FROM,
      misconfigured: true,
    });
  });
});

describe("getAuthPublicCapabilities", () => {
  test("mengembalikan ringkasan boolean tanpa membocorkan kredensial", () => {
    expect(getAuthPublicCapabilities({ NODE_ENV: "production" })).toEqual({
      googleEnabled: false,
      passwordResetEnabled: false,
    });
    expect(
      getAuthPublicCapabilities({
        NODE_ENV: "production",
        RESEND_API_KEY: "re_prod",
        GOOGLE_CLIENT_ID: "gid",
        GOOGLE_CLIENT_SECRET: "gsecret",
      }),
    ).toEqual({
      googleEnabled: true,
      passwordResetEnabled: true,
    });
  });
});
