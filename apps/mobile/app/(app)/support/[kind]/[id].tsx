import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchSupportCase, replyToCase } from "../../../../src/api/engagement";
import { ApiRequestError } from "../../../../src/api/client";
import { Button } from "../../../../src/components/button";
import { Field } from "../../../../src/components/field";
import { Notice } from "../../../../src/components/notice";
import { EmptyState, ErrorState, Header, Screen, SkeletonBlock, TextCard } from "../../../../src/components/seeker/ui";
import { useApiClient } from "../../../../src/services/api";

export default function SupportCaseScreen() {
  const params = useLocalSearchParams<{ kind: string; id: string }>();
  const kind = Array.isArray(params.kind) ? params.kind[0] : params.kind;
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const api = useApiClient();
  const queryClient = useQueryClient();
  const [reply, setReply] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const detail = useQuery({
    queryKey: ["support", kind, id],
    enabled: Boolean(kind && id),
    queryFn: () => fetchSupportCase(api, kind ?? "", id ?? ""),
  });
  const send = useMutation({
    mutationFn: () => replyToCase(api, kind ?? "", id ?? "", reply),
    onSuccess: async () => {
      setReply("");
      setMessage("Reply sent.");
      await queryClient.invalidateQueries({ queryKey: ["support"] });
    },
    onError: (error) => setMessage(error instanceof ApiRequestError ? error.message : "The reply could not be sent."),
  });
  const item = detail.data;
  return (
    <Screen scroll>
      <Header title={item?.reference || "Request"} subtitle={item ? `${item.subject} · ${item.status}` : "Support request"} onBack={() => router.back()} />
      {detail.isPending ? <SkeletonBlock /> : null}
      {detail.isError ? <ErrorState message={detail.error instanceof ApiRequestError ? detail.error.message : "This request could not be loaded."} onRetry={() => void detail.refetch()} /> : null}
      {detail.isSuccess && !item ? <EmptyState title="Request unavailable" body="This support request could not be read." /> : null}
      {item?.messages.map((entry) => (
        <TextCard key={entry.id} title="Message" body={entry.body} />
      ))}
      {item?.status === "AWAITING_USER" ? (
        <>
          <Field label="Reply" value={reply} onChangeText={setReply} multiline />
          <Button label="Send reply" loading={send.isPending} onPress={() => send.mutate()} />
        </>
      ) : null}
      {message ? <Notice message={message} tone={message === "Reply sent." ? "success" : "danger"} /> : null}
    </Screen>
  );
}
