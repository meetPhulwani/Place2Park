/** Build a multer-compatible photo part from an image picker asset. */
export function profilePhotoUpload(asset: {
  uri: string;
  mimeType?: string | null;
  fileSize?: number | null;
  fileName?: string | null;
}): { uri: string; name: string; type: string } | { error: string } {
  const uri = asset.uri?.trim() ?? "";
  if (!uri) return { error: "Upload a JPEG, PNG or WebP image up to 5 MB." };

  if (typeof asset.fileSize === "number" && asset.fileSize > 5 * 1024 * 1024) {
    return { error: "Upload a JPEG, PNG or WebP image up to 5 MB." };
  }

  let type = String(asset.mimeType ?? "").trim().toLowerCase();
  if (type === "image/jpg") type = "image/jpeg";

  const fromName = String(asset.fileName ?? "").match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase();
  const fromUri = uri.match(/\.([a-z0-9]+)(?:\?|#|$)/i)?.[1]?.toLowerCase();
  const extHint = fromName || fromUri || "";

  if (!type || type === "image/*" || type === "application/octet-stream") {
    if (extHint === "png") type = "image/png";
    else if (extHint === "webp") type = "image/webp";
    else if (extHint === "jpg" || extHint === "jpeg") type = "image/jpeg";
    else type = "image/jpeg";
  }

  if (type !== "image/jpeg" && type !== "image/png" && type !== "image/webp") {
    return { error: "Upload a JPEG, PNG or WebP image up to 5 MB." };
  }

  const ext = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
  return { uri, name: `profile.${ext}`, type };
}
