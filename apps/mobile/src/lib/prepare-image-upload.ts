import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { cacheDirectory, copyAsync } from "expo-file-system/legacy";

/**
 * Gallery URIs (`content://`, `ph://`) often fail in React Native FormData.
 * Re-encode to a local JPEG file:// URI that native uploadAsync can send intact.
 */
export async function prepareJpegUpload(uri: string, name = "profile.jpg") {
  try {
    const result = await manipulateAsync(uri, [{ resize: { width: 1280 } }], {
      compress: 0.85,
      format: SaveFormat.JPEG,
    });
    return { uri: result.uri, name, type: "image/jpeg" as const };
  } catch {
    try {
      const result = await manipulateAsync(uri, [], {
        compress: 0.9,
        format: SaveFormat.JPEG,
      });
      return { uri: result.uri, name, type: "image/jpeg" as const };
    } catch {
      if (!cacheDirectory) {
        throw new Error("Photo cache is unavailable on this device.");
      }
      const dest = `${cacheDirectory}upload-${Date.now()}-${name}`;
      await copyAsync({ from: uri, to: dest });
      return { uri: dest, name, type: "image/jpeg" as const };
    }
  }
}
