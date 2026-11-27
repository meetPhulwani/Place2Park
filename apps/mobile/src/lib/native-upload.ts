import { FileSystemUploadType, uploadAsync } from "expo-file-system/legacy";

/** Multipart file upload via the native Expo uploader (avoids broken RN FormData bodies). */
export async function uploadMultipartFile(input: {
  url: string;
  fileUri: string;
  fieldName: string;
  fileName: string;
  mimeType: string;
  token: string | null;
}): Promise<{ status: number; payload: Record<string, unknown> | null; body: string }> {
  const result = await uploadAsync(input.url, input.fileUri, {
    httpMethod: "POST",
    uploadType: FileSystemUploadType.MULTIPART,
    fieldName: input.fieldName,
    mimeType: input.mimeType,
    parameters: {},
    headers: {
      Accept: "application/json",
      ...(input.token ? { Authorization: `Bearer ${input.token}` } : {}),
    },
  });

  let payload: Record<string, unknown> | null = null;
  try {
    const parsed: unknown = JSON.parse(result.body);
    if (typeof parsed === "object" && parsed !== null) payload = parsed as Record<string, unknown>;
  } catch {
    payload = null;
  }

  return { status: result.status, payload, body: result.body };
}
