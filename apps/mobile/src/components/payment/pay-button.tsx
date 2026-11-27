import { useCallback, useEffect, useRef, useState } from "react";
import { Linking, Platform } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { createPaymentOrder, verifyPayment } from "../../api/payments";
import { fetchBooking } from "../../api/bookings";
import { ApiRequestError } from "../../api/client";
import { Button } from "../button";
import { Notice } from "../notice";
import { PaymentMethodSheet, type PaymentMethodChoice } from "./payment-method-sheet";
import { RazorpayCheckout, type CheckoutEvent } from "./razorpay-checkout";
import { verificationMessage, verificationOutcome, type PaymentOrder } from "../../lib/payments";
import { detectInstalledUpiApps, razorpayAppsForSelection, type UpiAppDescriptor, type UpiAppId } from "../../lib/upi-apps";
import { useAuth } from "../../services/auth-context";
import { useApiClient } from "../../services/api";

export function PayButton({
  bookingId,
  bookingCode,
  amountPaise,
}: {
  bookingId: string;
  bookingCode: string;
  amountPaise: number;
}) {
  const api = useApiClient();
  const { state } = useAuth();
  const queryClient = useQueryClient();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [method, setMethod] = useState<PaymentMethodChoice>("upi_app");
  const [order, setOrder] = useState<PaymentOrder | null>(null);
  const [checkoutMode, setCheckoutMode] = useState<PaymentMethodChoice>("upi_app");
  const [message, setMessage] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [upiApps, setUpiApps] = useState<UpiAppDescriptor[]>([]);
  const [selectedUpiApp, setSelectedUpiApp] = useState<UpiAppId | null>(null);
  const [upiMessage, setUpiMessage] = useState<string | null>(null);
  const [upiIntentSupported, setUpiIntentSupported] = useState(true);
  const lock = useRef(false);
  const user = state.status === "signed-in" ? state.user : null;

  const refreshUpiApps = useCallback(async () => {
    setDetecting(true);
    try {
      const result = await detectInstalledUpiApps((url) => Linking.canOpenURL(url), Platform.OS);
      setUpiApps(result.installed);
      setSelectedUpiApp(result.selectedId);
      setUpiMessage(result.message);
      setUpiIntentSupported(result.intentSupported);
      if (!result.intentSupported || result.installed.length === 0) {
        setMethod("upi_qr");
      } else {
        setMethod("upi_app");
      }
    } finally {
      setDetecting(false);
    }
  }, []);

  useEffect(() => {
    if (!sheetOpen) return;
    void refreshUpiApps();
  }, [sheetOpen, refreshUpiApps]);

  function openSheet() {
    if (lock.current) return;
    setMessage(null);
    setSuccess(false);
    setSheetOpen(true);
  }

  async function continuePayment(renewOrder = false, forcedMethod?: PaymentMethodChoice) {
    if (lock.current) return;
    const nextMethod = forcedMethod ?? method;
    if (nextMethod === "upi_app" && (!upiIntentSupported || upiApps.length === 0 || !selectedUpiApp)) {
      setMessage(upiMessage ?? "Choose a UPI app or pay using a QR code.");
      return;
    }
    lock.current = true;
    setBusy(true);
    setMessage(null);
    setSuccess(false);
    try {
      const next = await createPaymentOrder(api, bookingId, { renewOrder });
      setCheckoutMode(nextMethod);
      setMethod(nextMethod);
      setSheetOpen(false);
      setOrder(next);
    } catch (error) {
      lock.current = false;
      setBusy(false);
      setMessage(error instanceof ApiRequestError ? error.message : "A payment order could not be created.");
    }
  }

  async function pollBookingStatus(): Promise<"pending" | "paid" | "failed" | "expired"> {
    try {
      const detail = await fetchBooking(api, bookingId);
      if (detail.status === "CONFIRMED" || detail.status === "ACTIVE" || detail.paymentStatus === "PAID") return "paid";
      if (detail.status === "EXPIRED") return "expired";
      if (detail.status === "CANCELLED") return "failed";
      return "pending";
    } catch {
      return "pending";
    }
  }

  async function onEvent(event: CheckoutEvent) {
    setOrder(null);
    if (event.type === "pending_confirmed") {
      setSuccess(true);
      setMessage("Payment verified. Your booking is confirmed.");
      lock.current = false;
      setBusy(false);
      await queryClient.invalidateQueries({ queryKey: ["booking", bookingId] });
      await queryClient.invalidateQueries({ queryKey: ["bookings"] });
      await queryClient.invalidateQueries({ queryKey: ["payments"] });
      return;
    }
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

  const checkoutApps = razorpayAppsForSelection(upiApps, selectedUpiApp);

  return (
    <>
      <Button label="Pay now" loading={busy && !sheetOpen && !order} onPress={openSheet} />
      {message ? <Notice tone={success ? "success" : "danger"} message={message} /> : null}
      {message && !success && !order ? (
        <Button
          label="Pay with new QR"
          variant="secondary"
          disabled={busy}
          onPress={() => void continuePayment(true, "upi_qr")}
        />
      ) : null}
      <PaymentMethodSheet
        visible={sheetOpen}
        amountPaise={amountPaise}
        bookingCode={bookingCode}
        method={method}
        onChangeMethod={setMethod}
        upiApps={upiApps}
        selectedUpiApp={selectedUpiApp}
        onSelectUpiApp={setSelectedUpiApp}
        upiMessage={upiMessage}
        upiIntentSupported={upiIntentSupported}
        detecting={detecting}
        busy={busy}
        onClose={() => {
          if (busy) return;
          setSheetOpen(false);
        }}
        onContinue={() => void continuePayment(false)}
      />
      {order ? (
        <RazorpayCheckout
          order={order}
          mode={checkoutMode}
          upiApps={checkoutMode === "upi_app" ? checkoutApps : []}
          statusLabel="Payment pending"
          prefill={{ name: user?.name ?? "", email: user?.email ?? "", contact: user?.phone ?? "" }}
          onEvent={(event) => void onEvent(event)}
          onPollStatus={checkoutMode === "upi_qr" ? pollBookingStatus : undefined}
        />
      ) : null}
    </>
  );
}
