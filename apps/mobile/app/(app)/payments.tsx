import { useQuery } from "@tanstack/react-query";
import { listPayments } from "../../src/api/payments";
import { EmptyState, ErrorState, Header, Screen, SkeletonBlock, TextCard } from "../../src/components/seeker/ui";
import { formatInr } from "../../src/lib/money";
import { useApiClient } from "../../src/services/api";
import { useExpireSession } from "../../src/services/query";
import { ApiRequestError } from "../../src/api/client";

export default function PaymentsScreen() {
  const api = useApiClient();
  const payments = useQuery({ queryKey: ["payments"], queryFn: () => listPayments(api) });
  useExpireSession(payments.error);
  return (
    <Screen scroll>
      <Header title="Payments" subtitle="Amounts and refund status come from the server." />
      {payments.isPending ? <SkeletonBlock /> : null}
      {payments.isError ? <ErrorState message={payments.error instanceof ApiRequestError ? payments.error.message : "Payments could not be loaded."} onRetry={() => void payments.refetch()} /> : null}
      {payments.isSuccess && payments.data.length === 0 ? <EmptyState title="No payments yet" body="A payment appears here after a Razorpay order is created for a booking." /> : null}
      {payments.data?.map((payment) => {
        const title = [payment.spaceTitle || "Parking", payment.bookingCode].filter(Boolean).join(" · ");
        const statusLine = [formatInr(payment.amount), payment.status, payment.refundStatus ? `Refund ${payment.refundStatus}` : null].filter(Boolean).join(" · ");
        const receipt = payment.receiptEligible
          ? `Receipt · parking ${formatInr(payment.parkingFee)} · platform fee ${formatInr(payment.serviceFee)} · GST ${formatInr(payment.gstAmount)} · paid ${formatInr(payment.totalAmount)}${payment.start ? ` · ${payment.start}` : ""}`
          : "Receipt not available";
        return <TextCard key={payment.id} title={title} body={`${statusLine}\n${receipt}`} />;
      })}
    </Screen>
  );
}
