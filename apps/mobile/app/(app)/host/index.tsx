import { router, type Href } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { fetchHostOverview } from "../../../src/api/host";
import { SettingLink, SettingValue, SettingsCard } from "../../../src/components/settings-ui";
import { ErrorState, Header, Screen, SectionHeader, SkeletonBlock } from "../../../src/components/seeker/ui";
import { formatInr } from "../../../src/lib/money";
import { useApiClient } from "../../../src/services/api";
import { useExpireSession } from "../../../src/services/query";
import { ApiRequestError } from "../../../src/api/client";

export default function HostHomeScreen() {
  const api = useApiClient();
  const overview = useQuery({ queryKey: ["host", "overview"], queryFn: () => fetchHostOverview(api) });
  useExpireSession(overview.error);
  const data = overview.data;
  return (
    <Screen scroll>
      <Header title="Host" subtitle="Listings, arrivals, and earnings." onBack={() => router.back()} />
      {overview.isPending ? <SkeletonBlock /> : null}
      {overview.isError ? <ErrorState message={overview.error instanceof ApiRequestError ? overview.error.message : "The host overview could not be loaded."} onRetry={() => void overview.refetch()} /> : null}
      {data ? (
        <>
          <SectionHeader title="Overview" />
          <SettingsCard>
            <SettingValue label="Listings" value={String(data.listingCount)} />
            <SettingValue label="Active" value={String(data.activeListings)} />
            <SettingValue label="In review" value={String(data.pendingListings)} />
            <SettingValue label="This month" value={`${formatInr(data.monthEarning)} · ${data.monthBookings} bookings`} />
            <SettingValue label="Occupancy" value={`${data.occupancyPct}%`} />
          </SettingsCard>
        </>
      ) : null}
      <SectionHeader title="Tools" />
      <SettingsCard>
        <SettingLink label="Listings" onPress={() => router.push("/(app)/host/listings" as Href)} />
        <SettingLink label="Bookings" onPress={() => router.push("/(app)/host/bookings" as Href)} />
        <SettingLink label="Availability" onPress={() => router.push("/(app)/host/calendar" as Href)} />
        <SettingLink label="Earnings" onPress={() => router.push("/(app)/host/earnings" as Href)} />
      </SettingsCard>
    </Screen>
  );
}
