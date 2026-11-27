import { ApiRequestError } from "./client";
import { apiBaseUrl } from "../constants/env";
import { uploadMultipartFile } from "../lib/native-upload";
import { prepareJpegUpload } from "../lib/prepare-image-upload";
import { secureTokenStore } from "../lib/secure-storage";
import { assertUploadSuccess } from "../lib/upload-response";

export async function uploadListingPhoto(file: { uri: string; name: string; type: string }) {
  const token = await secureTokenStore.get();
  if (!token) throw new ApiRequestError("Your session has expired. Please log in again.", 401);
  let prepared: { uri: string; name: string; type: string };
  try {
    prepared = await prepareJpegUpload(file.uri, file.name.endsWith(".jpg") ? file.name : "listing.jpg");
  } catch (error) {
    throw new ApiRequestError(
      error instanceof Error && error.message ? error.message : "Couldn't prepare that photo for upload.",
      null
    );
  }
  const result = await uploadMultipartFile({
    url: `${apiBaseUrl()}/upload`,
    fileUri: prepared.uri,
    fieldName: "file",
    fileName: prepared.name,
    mimeType: prepared.type,
    token,
  });
  const data = assertUploadSuccess(result);
  if (!data.url) throw new ApiRequestError("The photo upload did not return a URL.", result.status);
  return { url: data.url, publicId: data.publicId ?? "" };
}
