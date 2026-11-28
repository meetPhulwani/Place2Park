import path from "node:path";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
};

/** MIME type for a console build file. CSS must be text/css or nosniff blocks it. */
export function consoleAssetType(file: string): string {
  return TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream";
}

/**
 * Console document CSP. Host listing photos are often absolute Cloudinary URLs
 * (or same-origin /uploads). Blocking CDN hosts made review thumbnails empty.
 */
export function consoleDocumentCsp(isProd: boolean): string {
  const script = isProd ? "'self'" : "'self' 'unsafe-inline'";
  return [
    "default-src 'self'",
    `script-src ${script}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https://res.cloudinary.com https://*.onrender.com https://api.place2park.me",
    "connect-src 'self' ws:",
    "base-uri 'none'",
    "frame-ancestors 'none'",
  ].join("; ");
}
