import { ApiRequestError, fieldErrorsFrom, messageFrom } from "../api/client";
import { mediaUrl } from "./media-url";

export function assertUploadSuccess(result: {
  status: number;
  payload: Record<string, unknown> | null;
}): { image?: string; url?: string; publicId?: string } {
  if (result.status < 200 || result.status >= 300 || !result.payload || result.payload.success !== true) {
    throw new ApiRequestError(messageFrom(result.payload, result.status), result.status, fieldErrorsFrom(result.payload));
  }
  const data = result.payload.data;
  if (typeof data !== "object" || data === null) return {};
  const row = data as Record<string, unknown>;
  return {
    image: typeof row.image === "string" ? mediaUrl(row.image) || row.image : undefined,
    url: typeof row.url === "string" ? mediaUrl(row.url) || row.url : undefined,
    publicId: typeof row.publicId === "string" ? row.publicId : undefined,
  };
}
