/**
 * Helper terpusat untuk menyelesaikan URL aset statis (sprite, background, ikon, audio).
 *
 * - Default (`NEXT_PUBLIC_ASSET_BASE_URL` kosong): mengembalikan path lokal `/...` dari `public/`.
 * - Mode Cloudflare R2 (`NEXT_PUBLIC_ASSET_BASE_URL=https://assets.domainmu.com`):
 *   otomatis memetakan path `/...` ke URL bucket R2 tanpa mengubah kode komponen maupun isi DB.
 */

export function normalizeAssetBaseUrl(raw?: string | null): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return "";
    }
    if (parsed.username || parsed.password) {
      return "";
    }
    const basePath = parsed.pathname.replace(/\/+$/, "");
    return `${parsed.origin}${basePath}`;
  } catch {
    return "";
  }
}

export function getAssetBaseUrl(override?: string | null): string {
  const raw =
    override !== undefined ? override : process.env.NEXT_PUBLIC_ASSET_BASE_URL;
  return normalizeAssetBaseUrl(raw);
}

export function resolveAssetUrl(
  assetPath: string,
  baseUrlOverride?: string | null,
): string {
  const trimmed = assetPath.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;

  const normalizedPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  const baseUrl = getAssetBaseUrl(baseUrlOverride);
  return baseUrl ? `${baseUrl}${normalizedPath}` : normalizedPath;
}

export function isAllowedAssetAudioUrl(
  url: string | null | undefined,
  baseUrlOverride?: string | null,
): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.includes("..")) return false;

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return true;
  }

  const baseUrl = getAssetBaseUrl(baseUrlOverride);
  if (baseUrl && trimmed.startsWith(`${baseUrl}/`)) {
    return true;
  }

  return false;
}
