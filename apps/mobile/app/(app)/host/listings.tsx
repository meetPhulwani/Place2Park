import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { router, type Href } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchHostListings, setListingStatus } from "../../../src/api/host";
import { ApiRequestError } from "../../../src/api/client";
import { Button } from "../../../src/components/button";
import { HostListingCard } from "../../../src/components/host/host-listing-card";
import { Notice } from "../../../src/components/notice";
import { BrandHeader } from "../../../src/components/brand-header";
import { Chip, Cluster, EmptyState, ErrorState, Header, Screen, Sheet, SkeletonBlock } from "../../../src/components/seeker/ui";
import { colors, fonts } from "../../../src/constants/theme";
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

  function openListing(id: string) {
    router.push({ pathname: "/(app)/host/listing-form", params: { id } } as unknown as Href);
  }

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
        <HostListingCard
          key={listing.id}
          listing={listing}
          onPress={() => openListing(listing.id)}
          actions={
            <Cluster>
              <Chip label="Edit" onPress={() => openListing(listing.id)} />
              {listing.status === "PAUSED" ? <Chip label="Activate" onPress={() => status.mutate({ id: listing.id, action: "activate" })} /> : null}
              {listing.status === "ACTIVE" || listing.status === "VERIFIED" ? (
                <Chip label="Pause" onPress={() => status.mutate({ id: listing.id, action: "pause" })} />
              ) : null}
              {listing.status === "DRAFT" || listing.status === "REJECTED" ? (
                <Chip label="Verify and Publish" onPress={() => status.mutate({ id: listing.id, action: "submit" })} />
              ) : null}
              <Chip label="Delete" onPress={() => setPendingDelete(listing.id)} />
            </Cluster>
          }
        />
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
});
