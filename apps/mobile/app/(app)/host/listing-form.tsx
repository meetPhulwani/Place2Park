import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createHostListing, updateHostListing } from "../../../src/api/host";
import { ApiRequestError } from "../../../src/api/client";
import { Button } from "../../../src/components/button";
import { Field } from "../../../src/components/field";
import { Notice } from "../../../src/components/notice";
import { BrandHeader } from "../../../src/components/brand-header";
import { ListingPhotos, photosFromStored, readyListingImages, type ListingPhoto } from "../../../src/components/host/listing-photos";
import { listingOptionIcon } from "../../../src/components/host/listing-option-icons";
import { SelectionCard, SelectionGrid } from "../../../src/components/host/selection-card";
import { Chip, ErrorState, Header, Screen, SectionHeader, SkeletonBlock } from "../../../src/components/seeker/ui";
import { colors, fonts, layout } from "../../../src/constants/theme";
import {
  AMENITY_OPTIONS,
  LEVEL_OPTIONS,
  PROPERTY_TYPE_OPTIONS,
  SPACE_TYPE_OPTIONS,
  VEHICLE_COMPATIBILITY_OPTIONS,
  compatibilityFromVehicles,
  vehiclesFromCompatibility,
  type VehicleCompatibilityOption,
} from "../../../src/lib/listing-form";
import { listingRejectionMessage, listingStatusLabel } from "../../../src/lib/marketplace";
import { readCurrentLocation } from "../../../src/services/device-location";
import { useApiClient } from "../../../src/services/api";
import type { ApiClient } from "../../../src/api/client";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function clock(total: number) {
  const hour = Math.floor(total / 60);
  const minute = total % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function minutes(value: string) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const total = hour * 60 + minute;
  if (hour > 24 || minute > 59 || total > 1440) return null;
  return total;
}

function readWindows(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value
    .flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const row = item as { dayOfWeek?: unknown; startMinute?: unknown; endMinute?: unknown };
      if (typeof row.dayOfWeek !== "number" || typeof row.startMinute !== "number" || typeof row.endMinute !== "number") return [];
      return [{ dayOfWeek: row.dayOfWeek, startMinute: row.startMinute, endMinute: row.endMinute }];
    })
    .slice(0, 21);
}

function readDates(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && /^\d{4}-\d{2}-\d{2}$/.test(item)).slice(0, 90);
}

function readStoredImages(stored?: Record<string, unknown>) {
  if (!stored || !Array.isArray(stored.images)) return [] as { url: string; publicId: string; alt: string }[];
  return stored.images.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const image = item as { url?: unknown; publicId?: unknown; alt?: unknown };
    return typeof image.url === "string" ? [{ url: image.url, publicId: text(image.publicId), alt: text(image.alt) }] : [];
  });
}

export default function ListingFormScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const listingId = Array.isArray(params.id) ? params.id[0] : params.id;
  const api = useApiClient();
  const existing = useQuery({
    queryKey: ["host", "listing", listingId],
    enabled: Boolean(listingId),
    queryFn: () => api.request<{ listing: Record<string, unknown> }>(`/host/listings/${listingId}`),
  });
  if (listingId && existing.isPending) {
    return (
      <Screen scroll tabInset>
        <BrandHeader />
        <Header title="Edit listing" onBack={() => router.back()} />
        <SkeletonBlock />
      </Screen>
    );
  }
  if (listingId && existing.isError) {
    return (
      <Screen scroll tabInset>
        <BrandHeader />
        <Header title="Edit listing" onBack={() => router.back()} />
        <ErrorState message="This listing could not be loaded." onRetry={() => void existing.refetch()} />
      </Screen>
    );
  }
  return <ListingEditor api={api} listingId={listingId} stored={existing.data?.listing} />;
}

function ListingEditor({ api, listingId, stored }: { api: ApiClient; listingId?: string; stored?: Record<string, unknown> }) {
  const queryClient = useQueryClient();
  const currentStatus = text(stored?.status);
  const rejectionMessage = listingRejectionMessage(currentStatus, text(stored?.rejectionReason));
  const [title, setTitle] = useState(text(stored?.title));
  const [address, setAddress] = useState(text(stored?.address));
  const [area, setArea] = useState(text(stored?.area));
  const [city, setCity] = useState(text(stored?.city));
  const [price, setPrice] = useState(typeof stored?.pricePerHour === "number" ? String(stored.pricePerHour / 100) : "40");
  const [lat, setLat] = useState(typeof stored?.latitude === "number" ? String(stored.latitude) : "");
  const [lng, setLng] = useState(typeof stored?.longitude === "number" ? String(stored.longitude) : "");
  const [vehicleOption, setVehicleOption] = useState<VehicleCompatibilityOption>(() => {
    const saved = text(stored?.vehicleTypes)
      .split(",")
      .filter((item): item is "CAR" | "BIKE" => item === "CAR" || item === "BIKE");
    return compatibilityFromVehicles(saved.length ? saved : ["CAR"]);
  });
  const [propertyType, setPropertyType] = useState(text(stored?.propertyType) || "INDIVIDUAL");
  const [spaceType, setSpaceType] = useState(text(stored?.spaceType) || "PRIVATE");
  const [level, setLevel] = useState(text(stored?.level) || "GROUND");
  const [covered, setCovered] = useState(stored?.covered === true);
  const [evCharging, setEvCharging] = useState(stored?.evCharging === true);
  const [cctv, setCctv] = useState(stored?.cctv === true);
  const [securityGuard, setSecurityGuard] = useState(stored?.securityGuard === true);
  const [gated, setGated] = useState(stored?.gated === true);
  const [description, setDescription] = useState(text(stored?.description));
  const [accessInstructions, setAccessInstructions] = useState(text(stored?.accessInstructions));
  const [windows, setWindows] = useState(() => readWindows(stored?.availability));
  const [day, setDay] = useState(1);
  const [windowStart, setWindowStart] = useState("09:00");
  const [windowEnd, setWindowEnd] = useState("18:00");
  const [blockedDates, setBlockedDates] = useState(() => readDates(stored?.blockedDates));
  const [blockDate, setBlockDate] = useState("");
  const [confirmed, setConfirmed] = useState(stored?.selfParkingConfirmed === true);
  const [photos, setPhotos] = useState<ListingPhoto[]>(() =>
    photosFromStored(readStoredImages(stored), text(stored?.title) || "Parking")
  );
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ title: string; message: string } | null>(null);

  const amenityState: Record<(typeof AMENITY_OPTIONS)[number]["key"], boolean> = {
    covered,
    evCharging,
    cctv,
    securityGuard,
    gated,
  };

  function setAmenity(key: (typeof AMENITY_OPTIONS)[number]["key"], value: boolean) {
    if (key === "covered") setCovered(value);
    if (key === "evCharging") setEvCharging(value);
    if (key === "cctv") setCctv(value);
    if (key === "securityGuard") setSecurityGuard(value);
    if (key === "gated") setGated(value);
  }

  function buildBody(publish: boolean) {
    return {
      title,
      address,
      area,
      city,
      covered,
      vehicleTypes: vehiclesFromCompatibility(vehicleOption),
      latitude: Number(lat),
      longitude: Number(lng),
      selfParkingConfirmed: confirmed || publish,
      pricePerHour: Math.round(Number(price) * 100),
      images: readyListingImages(photos),
      publish,
      description,
      propertyType,
      spaceType,
      level,
      evCharging,
      cctv,
      securityGuard,
      gated,
      accessInstructions,
      vehicleSizeNotes: text(stored?.vehicleSizeNotes),
      overnightAllowed: stored?.overnightAllowed === true,
      rules: Array.isArray(stored?.rules) ? stored.rules : [],
      minDurationMins: typeof stored?.minDurationMins === "number" ? stored.minDurationMins : 60,
      maxDurationMins: typeof stored?.maxDurationMins === "number" ? stored.maxDurationMins : 1440,
      availability: windows,
      blockedDates,
    };
  }

  const save = useMutation({
    mutationFn: (publish: boolean) => {
      const body = buildBody(publish);
      return listingId ? updateHostListing(api, listingId, body) : createHostListing(api, body);
    },
    onSuccess: async (_data, publish) => {
      await queryClient.invalidateQueries({ queryKey: ["host"] });
      if (publish) {
        setSuccess({
          title: "Submitted for verification",
          message:
            "Your parking space was saved and sent for admin review. Status: Pending Verification. It stays hidden from seeker search until approved.",
        });
        return;
      }
      setSuccess({
        title: "Draft saved",
        message: "Your unfinished listing was saved as a draft. You can continue editing and submit it with Verify and Publish when ready.",
      });
    },
    onError: (err) => setError(err instanceof ApiRequestError ? err.message : "The listing could not be saved."),
  });

  function submit(publish: boolean) {
    setError(null);
    if (photos.some((photo) => photo.status === "uploading")) {
      setError("Wait for photo uploads to finish before saving.");
      return;
    }
    if (photos.some((photo) => photo.status === "failed")) {
      setError("Fix or remove failed photo uploads before saving.");
      return;
    }
    if (publish && readyListingImages(photos).length < 1) {
      setError("Add at least one photo before submitting for verification.");
      return;
    }
    if (publish && !confirmed) {
      setError("Confirm that drivers park their own cars before submitting for verification.");
      return;
    }
    save.mutate(publish);
  }

  async function locate() {
    const result = await readCurrentLocation();
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setLat(String(result.lat));
    setLng(String(result.lng));
  }

  if (success) {
    return (
      <Screen scroll tabInset>
        <BrandHeader />
        <Header title={success.title} onBack={() => router.back()} />
        <Text style={styles.confirm}>{success.message}</Text>
        <Button label="Done" onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen scroll tabInset>
      <BrandHeader />
      <Header
        title={listingId ? "Edit listing" : "New listing"}
        subtitle="The server checks the address, price, and photos."
        onBack={() => router.back()}
      />
      {currentStatus ? <Text style={styles.statusLine}>Current status: {listingStatusLabel(currentStatus)}</Text> : null}
      {rejectionMessage ? <Notice message={rejectionMessage} durationMs={12_000} /> : null}

      <SectionHeader title="Photos" subtitle="Select several images at once. The first photo is the cover." />
      <ListingPhotos
        photos={photos}
        setPhotos={setPhotos}
        altFallback={title || "Parking"}
        onError={(message) => setError(message)}
      />

      <Field label="Title" value={title} onChangeText={setTitle} />
      <Field label="Address" value={address} onChangeText={setAddress} />
      <Field label="Area" value={area} onChangeText={setArea} />
      <Field label="City" value={city} onChangeText={setCity} />
      <Field label="Price per hour (₹)" value={price} onChangeText={setPrice} keyboardType="number-pad" />
      <Field label="Latitude" value={lat} onChangeText={setLat} keyboardType="decimal-pad" />
      <Field label="Longitude" value={lng} onChangeText={setLng} keyboardType="decimal-pad" />
      <Button label="Use current location" variant="secondary" onPress={() => void locate()} />
      <Field label="Description" value={description} onChangeText={setDescription} multiline />
      <Field label="Access instructions" value={accessInstructions} onChangeText={setAccessInstructions} multiline />

      <SectionHeader title="Parking type" />
      <SelectionGrid>
        {PROPERTY_TYPE_OPTIONS.map((item) => {
          const selected = propertyType === item.value;
          return (
            <SelectionCard
              key={item.value}
              label={item.label}
              selected={selected}
              icon={listingOptionIcon(item.icon, selected)}
              onPress={() => setPropertyType(item.value)}
            />
          );
        })}
      </SelectionGrid>

      <SectionHeader title="Space style" />
      <SelectionGrid>
        {SPACE_TYPE_OPTIONS.map((item) => {
          const selected = spaceType === item.value;
          return (
            <SelectionCard
              key={item.value}
              label={item.label}
              selected={selected}
              icon={listingOptionIcon(item.icon, selected)}
              onPress={() => setSpaceType(item.value)}
            />
          );
        })}
      </SelectionGrid>

      <SectionHeader title="Level" />
      <SelectionGrid>
        {LEVEL_OPTIONS.map((item) => {
          const selected = level === item.value;
          return (
            <SelectionCard
              key={item.value}
              label={item.label}
              selected={selected}
              icon={listingOptionIcon(item.icon, selected)}
              onPress={() => setLevel(item.value)}
            />
          );
        })}
      </SelectionGrid>

      <SectionHeader title="Vehicle Type" subtitle="Choose who can park in this space." />
      <SelectionGrid>
        {VEHICLE_COMPATIBILITY_OPTIONS.map((item) => {
          const selected = vehicleOption === item.value;
          return (
            <SelectionCard
              key={item.value}
              label={item.label}
              selected={selected}
              icon={listingOptionIcon(item.icon, selected)}
              onPress={() => setVehicleOption(item.value)}
            />
          );
        })}
      </SelectionGrid>

      <SectionHeader title="Amenities" />
      <SelectionGrid>
        {AMENITY_OPTIONS.map((item) => {
          const selected = amenityState[item.key];
          return (
            <SelectionCard
              key={item.key}
              label={item.label}
              selected={selected}
              multi
              icon={listingOptionIcon(item.icon, selected)}
              onPress={() => setAmenity(item.key, !selected)}
            />
          );
        })}
      </SelectionGrid>

      <SectionHeader
        title="Weekly hours"
        subtitle={windows.length ? "Tap a window to remove it. An empty week stays open all day." : "No windows yet, so the space stays open all day."}
      />
      {DAYS.map((label, index) => (
        <Chip key={label} label={label} selected={day === index} onPress={() => setDay(index)} />
      ))}
      <Field label="Opens (HH:MM)" value={windowStart} onChangeText={setWindowStart} autoCapitalize="none" />
      <Field label="Closes (HH:MM)" value={windowEnd} onChangeText={setWindowEnd} autoCapitalize="none" />
      <Button
        label="Add weekly window"
        variant="secondary"
        onPress={() => {
          const startMinute = minutes(windowStart);
          const endMinute = minutes(windowEnd);
          if (startMinute === null || endMinute === null || endMinute <= startMinute) {
            setError("Enter weekly hours as HH:MM, with the close time after the open time.");
            return;
          }
          setWindows((current) => [...current, { dayOfWeek: day, startMinute, endMinute }].slice(0, 21));
          setError(null);
        }}
      />
      {windows.map((window, index) => (
        <Chip
          key={`${window.dayOfWeek}-${window.startMinute}-${index}`}
          label={`${DAYS[window.dayOfWeek] ?? "Day"} ${clock(window.startMinute)}–${clock(window.endMinute)}`}
          selected
          onPress={() => setWindows((current) => current.filter((_, item) => item !== index))}
        />
      ))}

      <SectionHeader title="Blocked dates" subtitle="These dates stay closed on the listing." />
      <Field label="Blocked date (YYYY-MM-DD)" value={blockDate} onChangeText={setBlockDate} autoCapitalize="none" />
      <Button
        label="Block this date on the listing"
        variant="secondary"
        onPress={() => {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(blockDate) || blockedDates.includes(blockDate)) {
            setError("Enter a new blocked date as YYYY-MM-DD.");
            return;
          }
          setBlockedDates((current) => [...current, blockDate].slice(0, 90));
          setBlockDate("");
          setError(null);
        }}
      />
      {blockedDates.map((item) => (
        <Chip key={item} label={item} selected onPress={() => setBlockedDates((current) => current.filter((date) => date !== item))} />
      ))}

      <Chip
        label={confirmed ? "Drivers park their own cars" : "Confirm self-parking"}
        selected={confirmed}
        onPress={() => setConfirmed((value) => !value)}
      />

      {error ? <Notice message={error} /> : null}
      <Button label="Save as draft" variant="secondary" loading={save.isPending} disabled={save.isPending} onPress={() => submit(false)} />
      <Button label="Verify and Publish" loading={save.isPending} disabled={save.isPending} onPress={() => submit(true)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  confirm: {
    color: colors.charcoal,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: layout.gap,
  },
  statusLine: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: layout.tight,
  },
});
