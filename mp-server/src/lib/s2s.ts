import type { Env } from "../types";
import { signS2sHeaders } from "./security";

/**
 * Helper S2S bertanda tangan HMAC-SHA256 dari Durable Object ke Next.js.
 * Menyertakan fallback otomatis `localhost`/`127.0.0.1` -> `[::1]` di dev lokal Windows.
 */
export async function postInternalApi(
  env: Env,
  path: string,
  payload: unknown,
  logTag: string,
): Promise<Response | null> {
  const baseUrl = (env.VERCEL_APP_URL ?? "http://localhost:3000").replace(
    /\/+$/,
    "",
  );
  const rawBody = JSON.stringify(payload);
  let headers: { "X-MP-Timestamp": string; "X-MP-Signature": string };
  try {
    headers = await signS2sHeaders(rawBody, env.MULTIPLAYER_SECRET);
  } catch (err) {
    console.error(`[${logTag}] Konfigurasi S2S belum lengkap:`, err);
    return null;
  }
  const endpoint = `${baseUrl}${path}`;

  const tryPost = async (url: string): Promise<Response | null> => {
    try {
      return await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...headers,
        },
        body: rawBody,
      });
    } catch (err) {
      console.error(`[${logTag}] S2S error di ${url}:`, err);
      return null;
    }
  };

  let res = await tryPost(endpoint);
  const localIpv4Match = baseUrl.match(
    /^http:\/\/(?:localhost|127\.0\.0\.1)(:\d+)?$/i,
  );
  if (localIpv4Match && (!res || res.status === 404)) {
    const port = localIpv4Match[1] ?? "";
    const fallbackUrl = `http://[::1]${port}${path}`;
    const retryRes = await tryPost(fallbackUrl);
    if (retryRes) res = retryRes;
  }

  if (!res?.ok) {
    const errText = res ? await res.text().catch(() => "") : "";
    console.error(
      `[${logTag}] S2S gagal (${res ? res.status : "NETWORK"}) di ${path}: ${errText.slice(0, 200)}`,
    );
    return null;
  }
  return res;
}
