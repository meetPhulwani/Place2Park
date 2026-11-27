const VEHICLE_TYPES = ["CAR", "BIKE"] as const;
export type BookableVehicle = (typeof VEHICLE_TYPES)[number];

/** Listing vehicle types are a comma-separated string. An empty value means cars. */
export function acceptedVehicleTypes(value: string | undefined): BookableVehicle[] {
  const accepted = String(value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter((item): item is BookableVehicle => item === "CAR" || item === "BIKE");
  return accepted.length > 0 ? accepted : ["CAR"];
}

export function vehicleFits(listingTypes: string | undefined, vehicleType: string): boolean {
  return acceptedVehicleTypes(listingTypes).includes(vehicleType as BookableVehicle);
}
