import { resolveAssetUrl } from "./asset-url";

export interface Model3DEntry {
  id: string;
  label: string;
  category: string;
  /** Jalur mentah `/3D/...` — wajib dilewatkan `resolveAssetUrl()` di client. */
  path: string;
  sizeBytes?: number;
  /** Hash konten pendek (8 hex) untuk cache-busting Cloudflare R2 otomatis. */
  version?: string;
}

export function buildModel3DUrl(
  entry: Pick<Model3DEntry, "path" | "version">,
  options?: { forceLocal?: boolean; baseUrlOverride?: string | null },
): string {
  const normalizedLocal = entry.path.startsWith("/")
    ? entry.path
    : `/${entry.path}`;
  const baseUrl = options?.forceLocal
    ? normalizedLocal
    : resolveAssetUrl(normalizedLocal, options?.baseUrlOverride);

  if (!entry.version) return baseUrl;
  const separator = baseUrl.includes("?") ? "&" : "?";
  return `${baseUrl}${separator}v=${encodeURIComponent(entry.version)}`;
}
