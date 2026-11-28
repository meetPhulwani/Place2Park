import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createPaymentOrder, verifyPayment } from "../../api/payments";
import { ApiRequestError } from "../../api/client";
import { Button } from "../button";
import { Notice } from "../notice";
import { RazorpayCheckout, type CheckoutEvent } from "./razorpay-checkout";
import { verificationMessage, verificationOutcome, type PaymentOrder } from "../../lib/payments";
import { useAuth } from "../../services/auth-context";
import { useApiClient } from "../../services/api";

export function PayButton({
  bookingId,
  bookingCode,
}: {
  bookingId: string;
  bookingCode: string;
  /** Kept for call-site compatibility; amount comes from the server order. */
  amountPaise?: number;
}) {
  const api = useApiClient();
  const { state } = useAuth();
  const queryClient = useQueryClient();
  const [order, setOrder] = useState<PaymentOrder | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const user = state.status === "signed-in" ? state.user : null;

  async function startCheckout(renewOrder = false) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage(null);
    setSuccess(false);
    setOrder(null);
    try {
      const next = await createPaymentOrder(api, bookingId, { renewOrder });
      setOrder(next);
    } catch (error) {
      lock.current = false;
      setBusy(false);
      setMessage(error instanceof ApiRequestError ? error.message : "A payment order could not be created.");
    }
  }

  async function onEvent(event: CheckoutEvent) {
    setOrder(null);
    if (event.type !== "success") {
      lock.current = false;
      setBusy(false);
      if (event.type === "dismissed") {
        setMessage("Checkout closed. Your reservation is still unpaid.");
      } else {
        setMessage(event.message);
      }
      return;
    }
    try {
      const verified = await verifyPayment(api, { bookingId, ...event });
      const outcome = verificationOutcome(verified);
      setSuccess(outcome !== "refunded");
      setMessage(verificationMessage(outcome));
      await queryClient.invalidateQueries({ queryKey: ["booking", bookingId] });
      await queryClient.invalidateQueries({ queryKey: ["bookings"] });
      await queryClient.invalidateQueries({ queryKey: ["payments"] });
    } catch (error) {
      setMessage(error instanceof ApiRequestError ? error.message : "Payment could not be verified. Your booking is still unpaid.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        label="Pay now"
        loading={busy && !order}
        disabled={busy}
        onPress={() => void startCheckout(false)}
      />
      {message ? <Notice tone={success ? "success" : "danger"} message={message} /> : null}
      {message && !success && !order ? (
        <Button label="Try again" variant="secondary" disabled={busy} onPress={() => void startCheckout(true)} />
      ) : null}
      {order ? (
        <RazorpayCheckout
          order={order}
          statusLabel={bookingCode ? `Booking ${bookingCode}` : "Payment pending"}
          prefill={{ name: user?.name ?? "", email: user?.email ?? "", contact: user?.phone ?? "" }}
          onEvent={(event) => void onEvent(event)}
        />
      ) : null}
    </>
  );
}
