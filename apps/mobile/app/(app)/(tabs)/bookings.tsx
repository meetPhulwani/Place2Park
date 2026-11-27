import { router, useFocusEffect, type Href } from "expo-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { listBookings } from "../../../src/api/bookings";
import { ApiRequestError } from "../../../src/api/client";
import { BrandHeader } from "../../../src/components/brand-header";
import { Button } from "../../../src/components/button";
import { BookingCard } from "../../../src/components/ui";
import { Chip, Cluster, EmptyState, ErrorState, Header, Screen, SkeletonBlock } from "../../../src/components/seeker/ui";
import { type BookingScope } from "../../../src/lib/booking";
import { useApiClient } from "../../../src/services/api";
import { useExpireSession } from "../../../src/services/query";

const SCOPES: { id: BookingScope; label: string }[] = [
  { id: "upcoming", label: "Upcoming" },
  { id: "past", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
];

export default function BookingsScreen() {
  const api = useApiClient();
  const [scope, setScope] = useState<BookingScope>("upcoming");
  const bookings = useInfiniteQuery({
    queryKey: ["bookings", scope],
    initialPageParam: 1,
    staleTime: 0,
    queryFn: ({ pageParam }) => listBookings(api, scope, pageParam),
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
  });
  const refresh = bookings.refetch;
  useFocusEffect(useCallback(() => {
    void refresh();
  }, [refresh]));
  useExpireSession(bookings.error);
  const rows = bookings.data?.pages.flatMap((page) => page.bookings) ?? [];

  return (
    <Screen scroll tabInset>
      <BrandHeader />
      <Header title="Bookings" subtitle="Upcoming includes pending holds, confirmed bookings, and active stays." />
      <Cluster>
        {SCOPES.map((item) => (
          <Chip key={item.id} label={item.label} selected={item.id === scope} onPress={() => setScope(item.id)} />
        ))}
      </Cluster>
      {bookings.isPending ? <SkeletonBlock /> : null}
      {bookings.isError ? (
        <ErrorState
          message={bookings.error instanceof ApiRequestError ? bookings.error.message : "Bookings could not be loaded."}
          onRetry={() => void bookings.refetch()}
        />
      ) : null}
      {bookings.isSuccess && rows.length === 0 ? <EmptyState title="No bookings here" body="Bookings you make will show in the matching group." /> : null}
      {rows.map((booking) => (
        <BookingCard
          key={booking.id}
          booking={booking}
          onPress={() => router.push({ pathname: "/(app)/booking/[id]", params: { id: booking.id } } as unknown as Href)}
        />
      ))}
      {bookings.hasNextPage ? <Button label="Load more" variant="secondary" loading={bookings.isFetchingNextPage} onPress={() => void bookings.fetchNextPage()} /> : null}
    </Screen>
  );
}
