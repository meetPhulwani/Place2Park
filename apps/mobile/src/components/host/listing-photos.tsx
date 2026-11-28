import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import ImagePlus from "lucide-react-native/icons/image-plus";
import RotateCcw from "lucide-react-native/icons/rotate-ccw";
import X from "lucide-react-native/icons/x";
import { uploadListingPhoto } from "../../api/uploads";
import { ApiRequestError } from "../../api/client";
import { Button } from "../button";
import { colors, fonts, layout } from "../../constants/theme";
import { MAX_LISTING_PHOTOS } from "../../lib/listing-form";

export type ListingPhoto = {
  id: string;
  url: string;
  publicId: string;
  alt: string;
  localUri?: string;
  status: "ready" | "uploading" | "failed";
  error?: string;
  fingerprint?: string;
};

function newId() {
  return `photo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function photosFromStored(
  images: { url: string; publicId: string; alt: string }[],
  altFallback: string
): ListingPhoto[] {
  return images.map((image) => ({
    id: newId(),
    url: image.url,
    publicId: image.publicId,
    alt: image.alt || altFallback,
    status: "ready" as const,
  }));
}

export function readyListingImages(photos: ListingPhoto[]) {
  return photos
    .filter((photo) => photo.status === "ready" && photo.url)
    .map((photo) => ({ url: photo.url, publicId: photo.publicId, alt: photo.alt }));
}

export function ListingPhotos({
  photos,
  setPhotos,
  altFallback,
  onError,
}: {
  photos: ListingPhoto[];
  setPhotos: (next: ListingPhoto[] | ((current: ListingPhoto[]) => ListingPhoto[])) => void;
  altFallback: string;
  onError: (message: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const busy = useRef(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const remaining = Math.max(0, MAX_LISTING_PHOTOS - photos.length);
  const gap = layout.tight;
  const tile = Math.floor((width - layout.screen * 2 - gap * 2) / 3);

  function patch(id: string, value: Partial<ListingPhoto>) {
    setPhotos((current) => current.map((item) => (item.id === id ? { ...item, ...value } : item)));
  }

  async function uploadAsset(id: string, sourceUri: string, mimeType?: string) {
    patch(id, { status: "uploading", error: undefined, localUri: sourceUri });
    try {
      const uploaded = await uploadListingPhoto({
        uri: sourceUri,
        name: "listing.jpg",
        type: mimeType ?? "image/jpeg",
      });
      patch(id, {
        status: "ready",
        url: uploaded.url,
        publicId: uploaded.publicId,
        localUri: sourceUri,
        error: undefined,
        alt: altFallback,
      });
    } catch (err) {
      const message = err instanceof ApiRequestError ? err.message : "The photo could not be uploaded.";
      patch(id, { status: "failed", error: message, localUri: sourceUri });
    }
  }

  async function pickPhotos() {
    if (remaining <= 0) {
      onError(`You can add up to ${MAX_LISTING_PHOTOS} photos.`);
      return;
    }
    if (busy.current) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      onError("Photo access is needed to upload listing images.");
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
      allowsMultipleSelection: true,
      selectionLimit: remaining,
    });
    if (picked.canceled || !picked.assets.length) return;

    let additions: ListingPhoto[] = [];
    setPhotos((current) => {
      const existingKeys = new Set(current.map((item) => item.fingerprint).filter(Boolean));
      additions = [];
      for (const asset of picked.assets) {
        const fingerprint = `${asset.assetId || asset.uri}|${asset.fileSize ?? 0}|${asset.width}x${asset.height}`;
        if (existingKeys.has(fingerprint)) continue;
        existingKeys.add(fingerprint);
        additions.push({
          id: newId(),
          url: "",
          publicId: "",
          alt: altFallback,
          localUri: asset.uri,
          status: "uploading",
          fingerprint,
        });
        if (current.length + additions.length >= MAX_LISTING_PHOTOS) break;
      }
      if (!additions.length) return current;
      return [...current, ...additions].slice(0, MAX_LISTING_PHOTOS);
    });

    if (!additions.length) {
      onError("Those photos are already selected.");
      return;
    }

    busy.current = true;
    try {
      for (const item of additions) {
        if (!item.localUri) continue;
        const asset = picked.assets.find((row) => row.uri === item.localUri);
        await uploadAsset(item.id, item.localUri, asset?.mimeType ?? undefined);
      }
    } finally {
      busy.current = false;
    }
  }

  function removePhoto(id: string) {
    setPhotos((current) => current.filter((item) => item.id !== id));
    if (previewId === id) setPreviewId(null);
  }

  function movePhoto(id: string, direction: -1 | 1) {
    setPhotos((current) => {
      const list = [...current];
      const index = list.findIndex((item) => item.id === id);
      if (index < 0) return current;
      const target = index + direction;
      if (target < 0 || target >= list.length) return current;
      const [row] = list.splice(index, 1);
      list.splice(target, 0, row!);
      return list;
    });
  }

  async function retryPhoto(photo: ListingPhoto) {
    if (!photo.localUri) {
      onError("Re-select this photo to upload it again.");
      return;
    }
    await uploadAsset(photo.id, photo.localUri);
  }

  const preview = photos.find((item) => item.id === previewId) ?? null;
  const previewUri = preview?.localUri || preview?.url || "";

  return (
    <View style={styles.wrap}>
      <View style={styles.grid}>
        {photos.map((photo, index) => {
          const uri = photo.localUri || photo.url;
          return (
            <View key={photo.id} style={[styles.tile, { width: tile, height: tile }]}>
              {uri ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Preview photo ${index + 1}`}
                  onPress={() => setPreviewId(photo.id)}
                >
                  <Image source={{ uri }} style={styles.image} />
                </Pressable>
              ) : (
                <View style={styles.placeholder} />
              )}
              {index === 0 && photo.status === "ready" ? (
                <View style={styles.coverBadge}>
                  <Text style={styles.coverLabel}>Cover</Text>
                </View>
              ) : null}
              {photo.status === "uploading" ? (
                <View style={styles.overlay}>
                  <ActivityIndicator color={colors.white} />
                </View>
              ) : null}
              {photo.status === "failed" ? (
                <View style={styles.overlay}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Retry upload"
                    onPress={() => void retryPhoto(photo)}
                    style={styles.retry}
                  >
                    <RotateCcw color={colors.white} size={16} strokeWidth={2} />
                    <Text style={styles.retryLabel}>Retry</Text>
                  </Pressable>
                </View>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Remove photo"
                onPress={() => removePhoto(photo.id)}
                style={styles.remove}
              >
                <X color={colors.white} size={14} strokeWidth={2.5} />
              </Pressable>
              <View style={styles.orderRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Move earlier"
                  disabled={index === 0}
                  onPress={() => movePhoto(photo.id, -1)}
                  style={styles.orderBtn}
                >
                  <ChevronLeft color={colors.charcoal} size={16} strokeWidth={2} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Move later"
                  disabled={index === photos.length - 1}
                  onPress={() => movePhoto(photo.id, 1)}
                  style={styles.orderBtn}
                >
                  <ChevronRight color={colors.charcoal} size={16} strokeWidth={2} />
                </Pressable>
              </View>
            </View>
          );
        })}
        {remaining > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add photos"
            onPress={() => void pickPhotos()}
            style={[styles.tile, styles.addTile, { width: tile, height: tile }]}
          >
            <ImagePlus color={colors.blue} size={22} strokeWidth={2} />
            <Text style={styles.addLabel}>Add photos</Text>
            <Text style={styles.addHint}>{remaining} left</Text>
          </Pressable>
        ) : null}
      </View>
      {photos.some((item) => item.status === "failed") ? (
        <Text style={styles.failNote}>Some uploads failed. Tap Retry on a photo, or remove it and pick again.</Text>
      ) : null}

      <Modal visible={Boolean(preview)} transparent animationType="fade" onRequestClose={() => setPreviewId(null)}>
        <View
          style={[
            styles.previewFill,
            { paddingTop: insets.top + layout.gap, paddingBottom: insets.bottom + layout.gap },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close preview"
            onPress={() => setPreviewId(null)}
            style={styles.previewClose}
          >
            <X color={colors.white} size={22} strokeWidth={2} />
          </Pressable>
          {previewUri ? <Image source={{ uri: previewUri }} style={styles.previewImage} resizeMode="contain" /> : null}
          {preview?.status === "failed" ? (
            <View style={styles.previewActions}>
              <Button label="Retry upload" onPress={() => void retryPhoto(preview)} />
            </View>
          ) : null}
          <Button label="Close" variant="secondary" onPress={() => setPreviewId(null)} />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: layout.tight, alignSelf: "stretch" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: layout.tight },
  tile: {
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: colors.soft,
    borderWidth: 1,
    borderColor: colors.border,
  },
  image: { width: "100%", height: "100%" },
  placeholder: { flex: 1, backgroundColor: colors.disabled },
  addTile: { alignItems: "center", justifyContent: "center", gap: 4, borderStyle: "dashed" },
  addLabel: { color: colors.blue, fontFamily: fonts.semibold, fontSize: 12 },
  addHint: { color: colors.muted, fontFamily: fonts.regular, fontSize: 11 },
  coverBadge: {
    position: "absolute",
    left: 6,
    top: 6,
    backgroundColor: colors.blue,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  coverLabel: { color: colors.white, fontFamily: fonts.semibold, fontSize: 10 },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(23,28,38,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  retry: { alignItems: "center", gap: 4 },
  retryLabel: { color: colors.white, fontFamily: fonts.semibold, fontSize: 12 },
  remove: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(23,28,38,0.72)",
    alignItems: "center",
    justifyContent: "center",
  },
  orderRow: {
    position: "absolute",
    left: 4,
    right: 4,
    bottom: 4,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  orderBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  failNote: { color: colors.danger, fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  previewFill: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.92)",
    paddingHorizontal: layout.screen,
    justifyContent: "center",
    gap: layout.gap,
  },
  previewClose: {
    position: "absolute",
    top: 48,
    right: layout.screen,
    width: layout.hit,
    height: layout.hit,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  previewImage: { width: "100%", height: "70%" },
  previewActions: { alignSelf: "stretch" },
});
