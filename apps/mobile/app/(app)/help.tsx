import { useState } from "react";
import { router, type Href } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createSupportTicket, fetchFaqs, fetchSupportCases, reportBooking, reportListing, sendFaqFeedback } from "../../src/api/engagement";
import { ApiRequestError } from "../../src/api/client";
import { Button } from "../../src/components/button";
import { Field } from "../../src/components/field";
import { Notice } from "../../src/components/notice";
import { SettingLink, SettingsCard } from "../../src/components/settings-ui";
import { Chip, Cluster, EmptyState, ErrorState, Header, Screen, SectionHeader, SkeletonBlock, TextCard } from "../../src/components/seeker/ui";
import { useApiClient } from "../../src/services/api";
import { useExpireSession } from "../../src/services/query";

const TICKET_CATEGORIES = ["ACCOUNT", "BOOKING", "PAYMENTS", "PAYOUTS", "LISTINGS", "MAPS", "BUG", "OTHER"] as const;
const REPORT_CATEGORIES = ["SPOT_UNAVAILABLE", "NO_ACCESS", "INCORRECT_LISTING", "PAYMENT_DISPUTE", "OTHER"] as const;
const LISTING_REASONS = ["INCORRECT_INFO", "UNSAFE", "FRAUD", "UNAVAILABLE", "OTHER"] as const;

export default function HelpScreen() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const faqs = useQuery({ queryKey: ["faqs"], queryFn: () => fetchFaqs(api) });
  const cases = useQuery({ queryKey: ["support"], queryFn: () => fetchSupportCases(api) });
  useExpireSession(cases.error);
  const [category, setCategory] = useState<(typeof TICKET_CATEGORIES)[number]>("BOOKING");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [bookingId, setBookingId] = useState("");
  const [reportCategory, setReportCategory] = useState<(typeof REPORT_CATEGORIES)[number]>("SPOT_UNAVAILABLE");
  const [reportBookingId, setReportBookingId] = useState("");
  const [reportDescription, setReportDescription] = useState("");
  const [listingId, setListingId] = useState("");
  const [listingReason, setListingReason] = useState<(typeof LISTING_REASONS)[number]>("INCORRECT_INFO");
  const [listingDetails, setListingDetails] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const ticket = useMutation({
    mutationFn: () => createSupportTicket(api, { category, subject, description, bookingId: bookingId.trim() || undefined }),
    onSuccess: async () => {
      setMessage("Support request sent.");
      setSubject("");
      setDescription("");
      await queryClient.invalidateQueries({ queryKey: ["support"] });
    },
    onError: (error) => setMessage(error instanceof ApiRequestError ? error.message : "The request could not be sent."),
  });
  const report = useMutation({
    mutationFn: () => reportBooking(api, { bookingId: reportBookingId.trim(), category: reportCategory, description: reportDescription }),
    onSuccess: async () => {
      setMessage("Report sent.");
      setReportDescription("");
      await queryClient.invalidateQueries({ queryKey: ["support"] });
    },
    onError: (error) => setMessage(error instanceof ApiRequestError ? error.message : "The report could not be sent."),
  });
  const listingReport = useMutation({
    mutationFn: () => reportListing(api, { spaceId: listingId.trim(), reason: listingReason, details: listingDetails }),
    onSuccess: () => {
      setMessage("Listing report sent.");
      setListingDetails("");
    },
    onError: (error) => setMessage(error instanceof ApiRequestError ? error.message : "The listing report could not be sent."),
  });
  const feedback = useMutation({
    mutationFn: (input: { id: string; helpful: boolean }) => sendFaqFeedback(api, input.id, input.helpful),
    onSuccess: () => setMessage("Thanks for the feedback."),
    onError: (error) => setMessage(error instanceof ApiRequestError ? error.message : "The feedback could not be saved."),
  });
  return (
    <Screen scroll>
      <Header title="Help" subtitle="Questions, support requests, and booking reports." />
      <SectionHeader title="FAQs" />
      {faqs.isPending ? <SkeletonBlock /> : null}
      {faqs.isError ? <ErrorState message="FAQs could not be loaded." onRetry={() => void faqs.refetch()} /> : null}
      {faqs.data?.map((faq) => (
        <TextCard key={faq.id} title={faq.question} body={faq.answer}>
          <Cluster>
            <Chip label="Helpful" onPress={() => feedback.mutate({ id: faq.id, helpful: true })} />
            <Chip label="Not helpful" onPress={() => feedback.mutate({ id: faq.id, helpful: false })} />
          </Cluster>
        </TextCard>
      ))}
      <SectionHeader title="Contact support" />
      <Cluster>
        {TICKET_CATEGORIES.map((item) => <Chip key={item} label={item} selected={item === category} onPress={() => setCategory(item)} />)}
      </Cluster>
      <Field label="Subject" value={subject} onChangeText={setSubject} />
      <Field label="What happened" value={description} onChangeText={setDescription} multiline />
      <Field label="Booking id, if this is about a booking" value={bookingId} onChangeText={setBookingId} autoCapitalize="none" />
      <Button label="Send request" loading={ticket.isPending} onPress={() => ticket.mutate()} />
      <SectionHeader title="Report a booking" />
      <Cluster>
        {REPORT_CATEGORIES.map((item) => <Chip key={item} label={item.split("_").join(" ")} selected={item === reportCategory} onPress={() => setReportCategory(item)} />)}
      </Cluster>
      <Field label="Booking id" value={reportBookingId} onChangeText={setReportBookingId} autoCapitalize="none" />
      <Field label="Description" value={reportDescription} onChangeText={setReportDescription} multiline />
      <Button label="Send report" variant="secondary" loading={report.isPending} onPress={() => report.mutate()} />
      <SectionHeader title="Report a listing" />
      <Cluster>
        {LISTING_REASONS.map((item) => <Chip key={item} label={item.split("_").join(" ")} selected={item === listingReason} onPress={() => setListingReason(item)} />)}
      </Cluster>
      <Field label="Listing id" value={listingId} onChangeText={setListingId} autoCapitalize="none" />
      <Field label="Details" value={listingDetails} onChangeText={setListingDetails} multiline />
      <Button label="Send listing report" variant="secondary" loading={listingReport.isPending} onPress={() => listingReport.mutate()} />
      {message ? <Notice message={message} tone={message.endsWith("sent.") ? "success" : "danger"} /> : null}
      <SectionHeader title="Your requests" />
      {cases.isError ? <ErrorState message="Requests could not be loaded." onRetry={() => void cases.refetch()} /> : null}
      {cases.isSuccess && cases.data.length === 0 ? <EmptyState title="No requests yet" body="Support tickets and reports you send will be listed here." /> : null}
      {cases.data && cases.data.length > 0 ? (
        <SettingsCard>
          {cases.data.map((item) => (
            <SettingLink
              key={`${item.kind}-${item.id}`}
              label={item.reference || item.subject}
              detail={item.status}
              onPress={() => router.push(`/(app)/support/${item.kind}/${item.id}` as Href)}
            />
          ))}
        </SettingsCard>
      ) : null}
    </Screen>
  );
}
