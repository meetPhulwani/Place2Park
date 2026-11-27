import { router, type Href } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { fetchNotifications } from "../../src/api/engagement";
import { ApiRequestError } from "../../src/api/client";
import { Button } from "../../src/components/button";
import { EmptyState, ErrorState, Header, Screen, SkeletonBlock, TextCard } from "../../src/components/seeker/ui";
import { useApiClient } from "../../src/services/api";
import { useExpireSession } from "../../src/services/query";

export default function NotificationsScreen() {
  const api = useApiClient();
  const notes = useQuery({ queryKey: ["notifications"], queryFn: () => fetchNotifications(api) });
  useExpireSession(notes.error);
  return (
    <Screen scroll>
      <Header title="Notifications" subtitle="Booking, payment, and refund notices stay on. Other notices follow your preferences." />
      {notes.isPending ? <SkeletonBlock /> : null}
      {notes.isError ? <ErrorState message={notes.error instanceof ApiRequestError ? notes.error.message : "Notifications could not be loaded."} onRetry={() => void notes.refetch()} /> : null}
      {notes.isSuccess && notes.data.length === 0 ? <EmptyState title="No notifications" body="Booking and payment updates will appear here." /> : null}
      {notes.data?.map((item) => (
        <TextCard key={item.id} title={item.title} body={item.body} />
      ))}
      <Button label="Notification preferences" variant="secondary" onPress={() => router.push("/(app)/settings/notifications" as Href)} />
    </Screen>
  );
}
