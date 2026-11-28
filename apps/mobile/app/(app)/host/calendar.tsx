import { useState } from "react";
import { router } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { blockSlot, fetchHostCalendar, fetchHostListings, unblockSlot } from "../../../src/api/host";
import { ApiRequestError } from "../../../src/api/client";
import { Button } from "../../../src/components/button";
import { Field } from "../../../src/components/field";
import { Notice } from "../../../src/components/notice";
import { BrandHeader } from "../../../src/components/brand-header";
import { Chip, Header, Screen } from "../../../src/components/seeker/ui";
import { useApiClient } from "../../../src/services/api";

export default function HostCalendarScreen() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const listings = useQuery({ queryKey: ["host", "listings"], queryFn: () => fetchHostListings(api) });
  const [spaceId, setSpaceId] = useState("");
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("Closed");
  const [message, setMessage] = useState<string | null>(null);
  const [tone, setTone] = useState<"success" | "danger">("danger");
  const selected = spaceId || listings.data?.[0]?.id || "";
  const calendar = useQuery({
    queryKey: ["host", "calendar", selected],
    enabled: Boolean(selected),
    queryFn: () => fetchHostCalendar(api, selected),
  });
  const block = useMutation({
    mutationFn: () => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Enter the date as YYYY-MM-DD.");
      const start = new Date(`${date}T00:00:00`);
      if (Number.isNaN(start.getTime())) throw new Error("Enter the date as YYYY-MM-DD.");
      const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
      return blockSlot(api, { spaceId: selected, start: start.toISOString(), end: end.toISOString(), reason });
    },
    onSuccess: async () => {
      setTone("success");
      setMessage("That date is blocked.");
      await queryClient.invalidateQueries({ queryKey: ["host", "calendar", selected] });
    },
    onError: (error) => {
      setTone("danger");
      setMessage(error instanceof ApiRequestError ? error.message : error instanceof Error ? error.message : "The date could not be blocked.");
    },
  });
  const unblock = useMutation({
    mutationFn: (id: string) => unblockSlot(api, id),
    onSuccess: async () => {
      setTone("success");
      setMessage("The closure was removed.");
      await queryClient.invalidateQueries({ queryKey: ["host", "calendar", selected] });
    },
    onError: (error) => {
      setTone("danger");
      setMessage(error instanceof ApiRequestError ? error.message : "The closure could not be removed.");
    },
  });
  return (
    <Screen scroll tabInset>
      <BrandHeader />
      <Header title="Availability" subtitle="Weekly hours are set on the listing. Block a date here for a temporary closure." onBack={() => router.back()} />
      {listings.data?.map((listing) => <Chip key={listing.id} label={listing.title} selected={listing.id === selected} onPress={() => setSpaceId(listing.id)} />)}
      <Field label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} autoCapitalize="none" />
      <Field label="Reason" value={reason} onChangeText={setReason} />
      <Button label="Block this date" loading={block.isPending} onPress={() => block.mutate()} />
      {calendar.data?.map((slot) => (
        <Chip key={slot.id} label={`${slot.start.slice(0, 10)} ${slot.reason || "Closed"}`} selected onPress={() => unblock.mutate(slot.id)} />
      ))}
      {message ? <Notice message={message} tone={tone} /> : null}
    </Screen>
  );
}
