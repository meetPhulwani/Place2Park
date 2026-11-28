import { router, type Href } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchHostEarnings, requestPayout } from "../../../src/api/host";
import { ApiRequestError } from "../../../src/api/client";
import { Button } from "../../../src/components/button";
import { Notice } from "../../../src/components/notice";
import { SettingValue, SettingsCard } from "../../../src/components/settings-ui";
import { BrandHeader } from "../../../src/components/brand-header";
import { ErrorState, Header, Screen, SectionHeader, SkeletonBlock, TextCard } from "../../../src/components/seeker/ui";
import { formatInr } from "../../../src/lib/money";
import { useApiClient } from "../../../src/services/api";
import { useExpireSession } from "../../../src/services/query";

export default function HostEarningsScreen() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const earnings = useQuery({ queryKey: ["host", "earnings"], queryFn: () => fetchHostEarnings(api) });
  useExpireSession(earnings.error);
  const payout = useMutation({
    mutationFn: () => requestPayout(api),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["host", "earnings"] }),
  });
  const data = earnings.data;
  return (
    <Screen scroll tabInset>
      <BrandHeader />
      <Header title="Earnings" subtitle="Gross parking fees, the 10% host commission, and net earnings are calculated on the server." onBack={() => router.back()} />
      {earnings.isPending ? <SkeletonBlock /> : null}
      {earnings.isError ? <ErrorState message={earnings.error instanceof ApiRequestError ? earnings.error.message : "Earnings could not be loaded."} onRetry={() => void earnings.refetch()} /> : null}
      {data ? (
        <>
          <SectionHeader title="Totals" />
          <SettingsCard>
            <SettingValue label="Gross" value={formatInr(data.gross)} />
            <SettingValue label="Commission" value={formatInr(data.platformFees)} />
            <SettingValue label="Net" value={formatInr(data.net)} />
            <SettingValue label="Upcoming" value={formatInr(data.upcoming)} />
            <SettingValue label="Paid out" value={formatInr(data.paid)} />
            <SettingValue label="Transfer in progress" value={formatInr(data.pendingTransfer)} />
            <SettingValue label="Eligible" value={formatInr(data.eligible)} />
            <SettingValue label="Account" value={data.accountLast4 ? `ending ${data.accountLast4}${data.verified ? " · verified" : ""}` : "not added"} />
          </SettingsCard>
        </>
      ) : null}
      {data && !data.automaticTransfers ? (
        <TextCard title="Manual payouts" body="Payouts are requested manually. Automatic transfers are not enabled." />
      ) : null}
      <Button label="Bank details" variant="secondary" onPress={() => router.push("/(app)/settings/payments" as Href)} />
      {data && data.eligible > 0 ? <Button label="Request payout" loading={payout.isPending} onPress={() => payout.mutate()} /> : null}
      {payout.error instanceof ApiRequestError ? <Notice message={payout.error.message} /> : null}
    </Screen>
  );
}
