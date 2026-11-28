/** Host listing form helpers — vehicle UI options map to existing CAR/BIKE API values. */

export type ListingVehicleCode = "CAR" | "BIKE";
export type VehicleCompatibilityOption = "car" | "bike" | "both";

export const MAX_LISTING_PHOTOS = 8;

export const PROPERTY_TYPE_OPTIONS = [
  { value: "INDIVIDUAL", label: "Individual", icon: "home" },
  { value: "RESIDENTIAL_SOCIETY", label: "Society", icon: "building" },
  { value: "DRIVEWAY", label: "Driveway", icon: "road" },
  { value: "COMMERCIAL", label: "Commercial", icon: "store" },
  { value: "OFFICE", label: "Office", icon: "briefcase" },
  { value: "HOTEL", label: "Hotel", icon: "hotel" },
  { value: "BUSINESS", label: "Business", icon: "landmark" },
  { value: "OTHER", label: "Other", icon: "more" },
] as const;

export const SPACE_TYPE_OPTIONS = [
  { value: "PRIVATE", label: "Private", icon: "lock" },
  { value: "OPEN", label: "Open", icon: "sun" },
] as const;

export const LEVEL_OPTIONS = [
  { value: "BASEMENT", label: "Basement", icon: "basement" },
  { value: "GROUND", label: "Ground", icon: "ground" },
  { value: "PODIUM", label: "Podium", icon: "podium" },
  { value: "ROOFTOP", label: "Rooftop", icon: "rooftop" },
  { value: "STREET_LEVEL", label: "Street", icon: "street" },
] as const;

export const AMENITY_OPTIONS = [
  { key: "covered", label: "Covered", icon: "covered" },
  { key: "evCharging", label: "EV charging", icon: "ev" },
  { key: "cctv", label: "CCTV", icon: "cctv" },
  { key: "securityGuard", label: "Security", icon: "shield" },
  { key: "gated", label: "Gated", icon: "gate" },
] as const;

export const VEHICLE_COMPATIBILITY_OPTIONS = [
  { value: "car" as const, label: "Car", icon: "car" },
  { value: "bike" as const, label: "Scooty / Bike", icon: "bike" },
  { value: "both" as const, label: "Both", icon: "both" },
];

/** Map UI choice → existing listing.vehicleTypes array (CAR/BIKE only). */
export function vehiclesFromCompatibility(option: VehicleCompatibilityOption): ListingVehicleCode[] {
  if (option === "car") return ["CAR"];
  if (option === "bike") return ["BIKE"];
  return ["CAR", "BIKE"];
}

/** Map stored comma list / array → UI choice. */
export function compatibilityFromVehicles(vehicles: readonly string[]): VehicleCompatibilityOption {
  const set = new Set(vehicles.filter((item): item is ListingVehicleCode => item === "CAR" || item === "BIKE"));
  const hasCar = set.has("CAR");
  const hasBike = set.has("BIKE");
  if (hasCar && hasBike) return "both";
  if (hasBike && !hasCar) return "bike";
  return "car";
}
