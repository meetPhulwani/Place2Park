import { useState } from "react";
import { router, type Href } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { fetchHostBookings } from "../../../src/api/host";
import { BrandHeader } from "../../../src/components/brand-header";
import { Chip, Cluster, EmptyState, ErrorState, Header, Screen, SkeletonBlock, TextCard } from "../../../src/components/seeker/ui";
import { useApiClient } from "../../../src/services/api";
import { useExpireSession } from "../../../src/services/query";

const FILTERS = ["PENDING", "CONFIRMED", "ACTIVE", "COMPLETED", "CANCELLED"] as const;

export default function HostBookingsScreen() {
  const api = useApiClient();
  const [status, setStatus] = useState<(typeof FILTERS)[number]>("CONFIRMED");
  const bookings = useQuery({ queryKey: ["host", "bookings", status], queryFn: () => fetchHostBookings(api, status) });
  useExpireSession(bookings.error);
  return (
    <Screen scroll tabInset>
      <BrandHeader />
      <Header title="Parkings" onBack={() => router.back()} />
      <Cluster>
        {FILTERS.map((item) => <Chip key={item} label={item} selected={item === status} onPress={() => setStatus(item)} />)}
      </Cluster>
      {bookings.isPending ? <SkeletonBlock /> : null}
      {bookings.isError ? <ErrorState message="Bookings could not be loaded." onRetry={() => void bookings.refetch()} /> : null}
      {bookings.isSuccess && bookings.data.length === 0 ? <EmptyState title="No bookings" body="Bookings in this status will show here." /> : null}
      {bookings.data?.map((booking) => (
        <TextCard
          key={booking.id}
          title={`${booking.title} · ${booking.code || booking.status}`}
          body={`${booking.vehicleType} ${booking.vehiclePlate} · ${booking.driverName}`}
        >
          <Chip
            label="Open arrival"
            onPress={() =>
              router.push({
                pathname: "/(app)/host/booking/[id]",
                params: { id: booking.id, plate: booking.vehiclePlate, status: booking.status },
              } as unknown as Href)
            }
          />
        </TextCard>
      ))}
    </Screen>
  );
}
