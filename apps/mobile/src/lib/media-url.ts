import { apiBaseUrl } from "../constants/env";

/** Origin of the API host (without `/api`) for static `/uploads` and `/demo` assets. */
export function apiAssetOrigin(apiBase: string): string {
  const base = apiBase.trim();
  if (!base || base.startsWith("/")) return "";
  try {
    return new URL(base).origin;
  } catch {
    return "";
  }
}

/** Resolve listing and profile media so relative `/uploads` paths load on device. */
export function resolveMediaUrl(pathOrUrl: string | null | undefined, apiBase = apiBaseUrl()): string {
  if (!pathOrUrl) return "";
  const raw = pathOrUrl.trim();
  if (!raw) return "";
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith("data:") || raw.startsWith("blob:") || raw.startsWith("file:")) {
    return raw;
  }
  if (!raw.startsWith("/uploads") && !raw.startsWith("/demo")) {
    return raw;
  }
  const origin = apiAssetOrigin(apiBase);
  if (!origin) return raw;
  return `${origin}${raw.startsWith("/") ? raw : `/${raw}`}`;
}

export function mediaUrl(pathOrUrl: string | null | undefined): string {
  try {
    return resolveMediaUrl(pathOrUrl);
  } catch {
    return typeof pathOrUrl === "string" ? pathOrUrl.trim() : "";
  }
}
