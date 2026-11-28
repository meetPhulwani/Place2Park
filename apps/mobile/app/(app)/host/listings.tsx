import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { router, type Href } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchHostListings, setListingStatus } from "../../../src/api/host";
import { ApiRequestError } from "../../../src/api/client";
import { Button } from "../../../src/components/button";
import { Notice } from "../../../src/components/notice";
import { BrandHeader } from "../../../src/components/brand-header";
import { Chip, Cluster, EmptyState, ErrorState, Header, Screen, Sheet, SkeletonBlock, TextCard } from "../../../src/components/seeker/ui";
import { colors, fonts } from "../../../src/constants/theme";
import { listingRejectionMessage, listingStatusLabel } from "../../../src/lib/marketplace";
import { formatHourlyPrice } from "../../../src/lib/money";
import { useApiClient } from "../../../src/services/api";
import { useExpireSession } from "../../../src/services/query";

export default function HostListingsScreen() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const listings = useQuery({ queryKey: ["host", "listings"], queryFn: () => fetchHostListings(api) });
  useExpireSession(listings.error);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const status = useMutation({
    mutationFn: (input: { id: string; action: "pause" | "activate" | "submit" | "delete" }) => setListingStatus(api, input.id, input.action),
    onSuccess: () => {
      setPendingDelete(null);
      void queryClient.invalidateQueries({ queryKey: ["host"] });
    },
  });
  return (
    <Screen scroll tabInset>
      <BrandHeader />
      <Header title="My Spaces" onBack={() => router.back()} />
      <Button label="New listing" onPress={() => router.push("/(app)/host/listing-form" as Href)} />
      {listings.isPending ? <SkeletonBlock /> : null}
      {listings.isError ? <ErrorState message="Listings could not be loaded." onRetry={() => void listings.refetch()} /> : null}
      {listings.isSuccess && listings.data.length === 0 ? <EmptyState title="No listings yet" body="Create a parking space to start receiving bookings." /> : null}
      {status.error instanceof ApiRequestError ? <Notice message={status.error.message} /> : null}
      {listings.data?.map((listing) => (
        <TextCard
          key={listing.id}
          title={listing.title}
          body={`${listing.area} ${listing.city} · ${listingStatusLabel(listing.status)} · ${formatHourlyPrice(listing.pricePerHour)}`}
        >
          {listingRejectionMessage(listing.status, listing.rejectionReason) ? (
            <Text style={styles.rejectCopy}>{listingRejectionMessage(listing.status, listing.rejectionReason)}</Text>
          ) : null}
          <Cluster>
            <Chip label="Edit" onPress={() => router.push({ pathname: "/(app)/host/listing-form", params: { id: listing.id } } as unknown as Href)} />
            {listing.status === "PAUSED" ? <Chip label="Activate" onPress={() => status.mutate({ id: listing.id, action: "activate" })} /> : null}
            {listing.status === "ACTIVE" || listing.status === "VERIFIED" ? <Chip label="Pause" onPress={() => status.mutate({ id: listing.id, action: "pause" })} /> : null}
            {listing.status === "DRAFT" || listing.status === "REJECTED" ? (
              <Chip label="Verify and Publish" onPress={() => status.mutate({ id: listing.id, action: "submit" })} />
            ) : null}
            <Chip label="Delete" onPress={() => setPendingDelete(listing.id)} />
          </Cluster>
        </TextCard>
      ))}
      <Sheet visible={Boolean(pendingDelete)} title="Delete this listing?" onClose={() => setPendingDelete(null)}>
        <Text style={styles.sheetCopy}>The server keeps the listing when it still has an upcoming confirmed booking.</Text>
        <Button
          label="Delete listing"
          variant="danger"
          loading={status.isPending}
          onPress={() => pendingDelete && status.mutate({ id: pendingDelete, action: "delete" })}
        />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sheetCopy: { color: colors.charcoal, fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  rejectCopy: { color: colors.danger, fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
});
