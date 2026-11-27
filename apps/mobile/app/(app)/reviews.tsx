import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchPendingReviews, skipReview, submitReview } from "../../src/api/engagement";
import { ApiRequestError } from "../../src/api/client";
import { Button } from "../../src/components/button";
import { Field } from "../../src/components/field";
import { Notice } from "../../src/components/notice";
import { Chip, EmptyState, ErrorState, Header, Screen, SectionHeader, SkeletonBlock } from "../../src/components/seeker/ui";
import { colors, fonts } from "../../src/constants/theme";
import { useApiClient } from "../../src/services/api";
import { useExpireSession } from "../../src/services/query";

export default function ReviewsScreen() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const pending = useQuery({ queryKey: ["reviews", "pending"], queryFn: () => fetchPendingReviews(api) });
  useExpireSession(pending.error);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["reviews", "pending"] });
  return (
    <Screen scroll>
      <Header title="Reviews" subtitle="Reviews open after a booking is completed. The server limits how many you can skip." />
      {pending.isPending ? <SkeletonBlock /> : null}
      {pending.isError ? <ErrorState message={pending.error instanceof ApiRequestError ? pending.error.message : "Reviews could not be loaded."} onRetry={() => void pending.refetch()} /> : null}
      {pending.data?.blocked ? <Notice message="Submit a pending review before booking again." /> : null}
      {pending.isSuccess && pending.data.requests.length === 0 ? <EmptyState title="No reviews waiting" body="A completed booking will ask for a review here." /> : null}
      {pending.data?.requests.map((request) => (
        <ReviewForm key={request.id} id={request.id} bookingId={request.bookingId} prompt={request.prompt} title={request.spaceTitle} skipsRemaining={pending.data?.skipsRemaining ?? 0} onDone={() => void refresh()} />
      ))}
    </Screen>
  );
}

function ReviewForm({ id, bookingId, prompt, title, skipsRemaining, onDone }: { id: string; bookingId: string; prompt: string; title: string; skipsRemaining: number; onDone: () => void }) {
  const api = useApiClient();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const send = useMutation({
    mutationFn: () => submitReview(api, { bookingId, rating, comment }),
    onSuccess: onDone,
    onError: (err) => setError(err instanceof ApiRequestError ? err.message : "The review could not be saved."),
  });
  const skip = useMutation({
    mutationFn: () => skipReview(api, id),
    onSuccess: onDone,
    onError: (err) => setError(err instanceof ApiRequestError ? err.message : "This review could not be skipped."),
  });
  return (
    <>
      <SectionHeader title={title} subtitle={prompt} />
      <Text style={styles.skips}>Skips remaining: {skipsRemaining}</Text>
      <Chip label={`${rating} star${rating === 1 ? "" : "s"}`} selected onPress={() => setRating(rating === 5 ? 1 : rating + 1)} />
      <Field label="Comment" value={comment} onChangeText={setComment} />
      {error ? <Notice message={error} /> : null}
      <Button label="Submit review" loading={send.isPending} onPress={() => send.mutate()} />
      {skipsRemaining > 0 ? <Button label="Skip for now" variant="secondary" loading={skip.isPending} onPress={() => skip.mutate()} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  skips: { color: colors.muted, fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
});
