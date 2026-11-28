import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { createHostListing, updateHostListing } from "../../../src/api/host";
import { uploadListingPhoto } from "../../../src/api/uploads";
import { ApiRequestError } from "../../../src/api/client";
import { Button } from "../../../src/components/button";
import { Field } from "../../../src/components/field";
import { Notice } from "../../../src/components/notice";
import { BrandHeader } from "../../../src/components/brand-header";
import { Chip, ErrorState, Header, Screen, SectionHeader, SkeletonBlock } from "../../../src/components/seeker/ui";
import { readCurrentLocation } from "../../../src/services/device-location";
import { useApiClient } from "../../../src/services/api";
import type { ApiClient } from "../../../src/api/client";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const PROPERTY_TYPES = ["INDIVIDUAL", "RESIDENTIAL_SOCIETY", "DRIVEWAY", "COMMERCIAL", "OFFICE", "HOTEL", "BUSINESS", "OTHER"] as const;
const LEVELS = ["BASEMENT", "GROUND", "PODIUM", "ROOFTOP", "STREET_LEVEL"] as const;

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
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as { dayOfWeek?: unknown; startMinute?: unknown; endMinute?: unknown };
    if (typeof row.dayOfWeek !== "number" || typeof row.startMinute !== "number" || typeof row.endMinute !== "number") return [];
    return [{ dayOfWeek: row.dayOfWeek, startMinute: row.startMinute, endMinute: row.endMinute }];
  }).slice(0, 21);
}

function readDates(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && /^\d{4}-\d{2}-\d{2}$/.test(item)).slice(0, 90);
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
  const [title, setTitle] = useState(text(stored?.title));
  const [address, setAddress] = useState(text(stored?.address));
  const [area, setArea] = useState(text(stored?.area));
  const [city, setCity] = useState(text(stored?.city));
  const [price, setPrice] = useState(typeof stored?.pricePerHour === "number" ? String(stored.pricePerHour / 100) : "40");
  const [lat, setLat] = useState(typeof stored?.latitude === "number" ? String(stored.latitude) : "");
  const [lng, setLng] = useState(typeof stored?.longitude === "number" ? String(stored.longitude) : "");
  const [vehicles, setVehicles] = useState<("CAR" | "BIKE")[]>(() => {
    const saved = text(stored?.vehicleTypes).split(",").filter((item): item is "CAR" | "BIKE" => item === "CAR" || item === "BIKE");
    return saved.length ? saved : ["CAR"];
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
  const [publish, setPublish] = useState(false);
  const [confirmed, setConfirmed] = useState(stored?.selfParkingConfirmed === true);
  const [images, setImages] = useState<{ url: string; publicId: string; alt: string }[]>(() => Array.isArray(stored?.images) ? stored.images.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const image = item as { url?: unknown; publicId?: unknown; alt?: unknown };
    return typeof image.url === "string" ? [{ url: image.url, publicId: text(image.publicId), alt: text(image.alt) }] : [];
  }) : []);
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => {
      const body = {
        title,
        address,
        area,
        city,
        covered,
        vehicleTypes: vehicles,
        latitude: Number(lat),
        longitude: Number(lng),
        selfParkingConfirmed: confirmed || publish,
        pricePerHour: Math.round(Number(price) * 100),
        images,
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
      return listingId ? updateHostListing(api, listingId, body) : createHostListing(api, body);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["host"] });
      router.back();
    },
    onError: (err) => setError(err instanceof ApiRequestError ? err.message : "The listing could not be saved."),
  });
  async function locate() {
    const result = await readCurrentLocation();
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setLat(String(result.lat));
    setLng(String(result.lng));
  }
  async function addPhoto() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError("Photo access is needed to upload a listing image.");
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.7 });
    if (picked.canceled || !picked.assets[0]) return;
    const asset = picked.assets[0];
    try {
      const uploaded = await uploadListingPhoto({ uri: asset.uri, name: "listing.jpg", type: asset.mimeType ?? "image/jpeg" });
      setImages((current) => [...current, { url: uploaded.url, publicId: uploaded.publicId, alt: title || "Parking" }].slice(0, 8));
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "The photo could not be uploaded.");
    }
  }
  return (
    <Screen scroll tabInset>
      <BrandHeader />
      <Header title={listingId ? "Edit listing" : "New listing"} subtitle="The server checks the address, price, and photos." onBack={() => router.back()} />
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
      {PROPERTY_TYPES.map((item) => <Chip key={item} label={item.split("_").join(" ")} selected={propertyType === item} onPress={() => setPropertyType(item)} />)}
      <Chip label="Private" selected={spaceType === "PRIVATE"} onPress={() => setSpaceType("PRIVATE")} />
      <Chip label="Open" selected={spaceType === "OPEN"} onPress={() => setSpaceType("OPEN")} />
      {LEVELS.map((item) => <Chip key={item} label={item.split("_").join(" ")} selected={level === item} onPress={() => setLevel(item)} />)}
      <SectionHeader title="Vehicles and amenities" />
      <Chip label="Car" selected={vehicles.includes("CAR")} onPress={() => setVehicles((current) => current.includes("CAR") ? (current.length === 1 ? current : current.filter((item) => item !== "CAR")) : [...current, "CAR"])} />
      <Chip label="Bike" selected={vehicles.includes("BIKE")} onPress={() => setVehicles((current) => current.includes("BIKE") ? (current.length === 1 ? current : current.filter((item) => item !== "BIKE")) : [...current, "BIKE"])} />
      <Chip label="Covered" selected={covered} onPress={() => setCovered((value) => !value)} />
      <Chip label="EV charging" selected={evCharging} onPress={() => setEvCharging((value) => !value)} />
      <Chip label="CCTV" selected={cctv} onPress={() => setCctv((value) => !value)} />
      <Chip label="Security guard" selected={securityGuard} onPress={() => setSecurityGuard((value) => !value)} />
      <Chip label="Gated" selected={gated} onPress={() => setGated((value) => !value)} />
      <SectionHeader title="Weekly hours" subtitle={windows.length ? "Tap a window to remove it. An empty week stays open all day." : "No windows yet, so the space stays open all day."} />
      {DAYS.map((label, index) => <Chip key={label} label={label} selected={day === index} onPress={() => setDay(index)} />)}
      <Field label="Opens (HH:MM)" value={windowStart} onChangeText={setWindowStart} autoCapitalize="none" />
      <Field label="Closes (HH:MM)" value={windowEnd} onChangeText={setWindowEnd} autoCapitalize="none" />
      <Button label="Add weekly window" variant="secondary" onPress={() => {
        const startMinute = minutes(windowStart);
        const endMinute = minutes(windowEnd);
        if (startMinute === null || endMinute === null || endMinute <= startMinute) {
          setError("Enter weekly hours as HH:MM, with the close time after the open time.");
          return;
        }
        setWindows((current) => [...current, { dayOfWeek: day, startMinute, endMinute }].slice(0, 21));
        setError(null);
      }} />
      {windows.map((window, index) => (
        <Chip key={`${window.dayOfWeek}-${window.startMinute}-${index}`} label={`${DAYS[window.dayOfWeek] ?? "Day"} ${clock(window.startMinute)}–${clock(window.endMinute)}`} selected onPress={() => setWindows((current) => current.filter((_, item) => item !== index))} />
      ))}
      <SectionHeader title="Blocked dates" subtitle="These dates stay closed on the listing." />
      <Field label="Blocked date (YYYY-MM-DD)" value={blockDate} onChangeText={setBlockDate} autoCapitalize="none" />
      <Button label="Block this date on the listing" variant="secondary" onPress={() => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(blockDate) || blockedDates.includes(blockDate)) {
          setError("Enter a new blocked date as YYYY-MM-DD.");
          return;
        }
        setBlockedDates((current) => [...current, blockDate].slice(0, 90));
        setBlockDate("");
        setError(null);
      }} />
      {blockedDates.map((item) => <Chip key={item} label={item} selected onPress={() => setBlockedDates((current) => current.filter((date) => date !== item))} />)}
      <Chip label={confirmed ? "Drivers park their own cars" : "Confirm self-parking"} selected={confirmed} onPress={() => setConfirmed((value) => !value)} />
      <Chip label={publish ? "Submit for review" : "Save as draft"} selected={publish} onPress={() => setPublish((value) => !value)} />
      <Button label={images.length ? `${images.length} photo${images.length === 1 ? "" : "s"} added` : "Add photo"} variant="secondary" onPress={() => void addPhoto()} />
      {error ? <Notice message={error} /> : null}
      <Button label="Save listing" loading={save.isPending} onPress={() => save.mutate()} />
    </Screen>
  );
}
