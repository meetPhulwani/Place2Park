import { useCallback, useEffect, useRef, useState } from "react";
import { Modal } from "react-native";
import { router, type Href } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { createPaymentOrder, verifyPayment } from "../../api/payments";
import { ApiRequestError } from "../../api/client";
import { Button } from "../button";
import { PaymentResultScreen, type PaymentResultKind } from "./payment-result-screen";
import { RazorpayCheckout, type CheckoutEvent } from "./razorpay-checkout";
import { verificationMessage, verificationOutcome, type PaymentOrder } from "../../lib/payments";
import { useAuth } from "../../services/auth-context";
import { useApiClient } from "../../services/api";

const SUCCESS_AUTO_NAV_MS = 3000;

type ResultState = {
  kind: PaymentResultKind;
  message?: string | null;
  amountPaise?: number | null;
};

export function PayButton({
  bookingId,
  bookingCode,
  amountPaise,
}: {
  bookingId: string;
  bookingCode: string;
  /** Display-only fallback; authoritative amount comes from the server order. */
  amountPaise?: number;
}) {
  const api = useApiClient();
  const { state } = useAuth();
  const queryClient = useQueryClient();
  const [order, setOrder] = useState<PaymentOrder | null>(null);
  const [result, setResult] = useState<ResultState | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const navigated = useRef(false);
  const lastOrderAmount = useRef<number | null>(null);
  const user = state.status === "signed-in" ? state.user : null;

  const goToBookingDetails = useCallback(() => {
    if (navigated.current) return;
    navigated.current = true;
    setResult(null);
    router.replace({ pathname: "/(app)/booking/[id]", params: { id: bookingId } } as unknown as Href);
  }, [bookingId]);

  const dismissResult = useCallback(() => {
    setResult(null);
  }, []);

  useEffect(() => {
    if (result?.kind !== "success") return;
    const timer = setTimeout(() => {
      goToBookingDetails();
    }, SUCCESS_AUTO_NAV_MS);
    return () => clearTimeout(timer);
  }, [result?.kind, goToBookingDetails]);

  async function startCheckout(renewOrder = false) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setResult(null);
    navigated.current = false;
    setOrder(null);
    try {
      const next = await createPaymentOrder(api, bookingId, { renewOrder });
      lastOrderAmount.current = next.amount;
      setOrder(next);
    } catch (error) {
      lock.current = false;
      setBusy(false);
      setResult({
        kind: "failed",
        message: error instanceof ApiRequestError ? error.message : "A payment order could not be created.",
        amountPaise: amountPaise ?? lastOrderAmount.current,
      });
    }
  }

  async function onEvent(event: CheckoutEvent) {
    setOrder(null);
    if (event.type === "dismissed") {
      lock.current = false;
      setBusy(false);
      setResult({
        kind: "cancelled",
        message: "Checkout closed. Your reservation is still unpaid.",
        amountPaise: lastOrderAmount.current ?? amountPaise,
      });
      return;
    }
    if (event.type === "failed") {
      lock.current = false;
      setBusy(false);
      setResult({
        kind: "failed",
        message: event.message,
        amountPaise: lastOrderAmount.current ?? amountPaise,
      });
      return;
    }

    // Razorpay client success is not enough — show pending until backend verify finishes.
    setResult({
      kind: "pending",
      message: null,
      amountPaise: lastOrderAmount.current ?? amountPaise,
    });
    try {
      const verified = await verifyPayment(api, { bookingId, ...event });
      const outcome = verificationOutcome(verified);
      if (outcome === "refunded") {
        setResult({
          kind: "failed",
          message: verificationMessage(outcome),
          amountPaise: lastOrderAmount.current ?? amountPaise,
        });
        return;
      }
      // Success UI only after backend verifyPayment confirms (including already_paid).
      setResult({
        kind: "success",
        message: null,
        amountPaise: lastOrderAmount.current ?? amountPaise,
      });
      await queryClient.invalidateQueries({ queryKey: ["booking", bookingId] });
      await queryClient.invalidateQueries({ queryKey: ["bookings"] });
      await queryClient.invalidateQueries({ queryKey: ["payments"] });
    } catch (error) {
      setResult({
        kind: "failed",
        message:
          error instanceof ApiRequestError
            ? error.message
            : "Payment could not be verified. Your booking is still unpaid.",
        amountPaise: lastOrderAmount.current ?? amountPaise,
      });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function onResultDone() {
    if (result?.kind === "success") {
      goToBookingDetails();
      return;
    }
    // Failed / cancelled / pending: close overlay; user remains on booking details.
    dismissResult();
  }

  function onRetryPayment() {
    dismissResult();
    void startCheckout(true);
  }

  return (
    <>
      <Button label="Pay now" loading={busy && !order && !result} disabled={busy || Boolean(result)} onPress={() => void startCheckout(false)} />
      {order ? (
        <RazorpayCheckout
          order={order}
          statusLabel={bookingCode ? `Booking ${bookingCode}` : "Payment pending"}
          prefill={{ name: user?.name ?? "", email: user?.email ?? "", contact: user?.phone ?? "" }}
          onEvent={(event) => void onEvent(event)}
        />
      ) : null}
      <Modal
        visible={Boolean(result)}
        animationType="fade"
        onRequestClose={onResultDone}
        statusBarTranslucent
      >
        {result ? (
          <PaymentResultScreen
            kind={result.kind}
            bookingCode={bookingCode}
            amountPaise={result.amountPaise}
            message={result.message}
            onDone={onResultDone}
            onRetry={result.kind === "failed" ? onRetryPayment : undefined}
          />
        ) : null}
      </Modal>
    </>
  );
}
