import { useCallback, useEffect, useRef, useState } from "react";
import { Modal, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, type Href } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { createPaymentOrder, verifyPayment } from "../../api/payments";
import { ApiRequestError } from "../../api/client";
import { Button } from "../button";
import { Notice } from "../notice";
import { RazorpayCheckout, type CheckoutEvent } from "./razorpay-checkout";
import { verificationMessage, verificationOutcome, type PaymentOrder } from "../../lib/payments";
import { colors, fonts, layout, type } from "../../constants/theme";
import { useAuth } from "../../services/auth-context";
import { useApiClient } from "../../services/api";

const SUCCESS_AUTO_NAV_MS = 3000;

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
  const insets = useSafeAreaInsets();
  const [order, setOrder] = useState<PaymentOrder | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [showSuccessScreen, setShowSuccessScreen] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const navigated = useRef(false);
  const user = state.status === "signed-in" ? state.user : null;

  const goToBookingDetails = useCallback(() => {
    if (navigated.current) return;
    navigated.current = true;
    setShowSuccessScreen(false);
    router.replace({ pathname: "/(app)/booking/[id]", params: { id: bookingId } } as unknown as Href);
  }, [bookingId]);

  useEffect(() => {
    if (!showSuccessScreen) return;
    const timer = setTimeout(() => {
      goToBookingDetails();
    }, SUCCESS_AUTO_NAV_MS);
    return () => clearTimeout(timer);
  }, [showSuccessScreen, goToBookingDetails]);

  async function startCheckout(renewOrder = false) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage(null);
    setSuccess(false);
    setShowSuccessScreen(false);
    navigated.current = false;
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
      setSuccess(false);
      setShowSuccessScreen(false);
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
      if (outcome === "refunded") {
        setSuccess(false);
        setShowSuccessScreen(false);
        setMessage(verificationMessage(outcome));
        return;
      }
      // Success UI only after backend verifyPayment confirms (including already_paid).
      setSuccess(true);
      setMessage(null);
      setShowSuccessScreen(true);
      await queryClient.invalidateQueries({ queryKey: ["booking", bookingId] });
      await queryClient.invalidateQueries({ queryKey: ["bookings"] });
      await queryClient.invalidateQueries({ queryKey: ["payments"] });
    } catch (error) {
      setSuccess(false);
      setShowSuccessScreen(false);
      setMessage(error instanceof ApiRequestError ? error.message : "Payment could not be verified. Your booking is still unpaid.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <Button label="Pay now" loading={busy && !order} disabled={busy || showSuccessScreen} onPress={() => void startCheckout(false)} />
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
      <Modal visible={showSuccessScreen} animationType="fade" onRequestClose={goToBookingDetails} statusBarTranslucent>
        <View style={[styles.successFill, { paddingTop: insets.top + layout.gap, paddingBottom: insets.bottom + layout.gap }]}>
          <Text style={styles.successTitle}>Payment successful</Text>
          <Text style={styles.successBody}>
            {bookingCode ? `Booking ${bookingCode} is confirmed.` : "Your booking is confirmed."} You can continue to the booking details.
          </Text>
          <Button label="Done" onPress={goToBookingDetails} />
          <Text style={styles.successHint}>Continuing automatically…</Text>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  successFill: {
    flex: 1,
    backgroundColor: colors.white,
    paddingHorizontal: layout.screen,
    justifyContent: "center",
    gap: layout.gap,
  },
  successTitle: { ...type.screen, textAlign: "center" },
  successBody: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
  },
  successHint: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
  },
});
