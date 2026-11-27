import { useEffect, useRef } from "react";
import { Linking, Modal, StyleSheet, Text, View } from "react-native";
import { WebView, type WebViewMessageEvent, type WebViewNavigation } from "react-native-webview";
import type { PaymentOrder } from "../../lib/payments";
import {
  buildCheckoutOptions,
  QR_POLL_INTERVAL_MS,
  QR_POLL_MAX_ATTEMPTS,
  type CheckoutPaymentMode,
  type CheckoutPrefill,
} from "../../lib/razorpay-checkout-options";
import { isUpiDeepLink, type RazorpayUpiAppCode } from "../../lib/upi-apps";
import { colors, fonts, layout } from "../../constants/theme";
import { formatInr } from "../../lib/money";

export type CheckoutEvent =
  | { type: "success"; razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string }
  | { type: "dismissed" }
  | { type: "failed"; message: string }
  | { type: "pending_confirmed" };

function htmlValue(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);
}

export function checkoutDocument(
  order: PaymentOrder,
  prefill: CheckoutPrefill,
  mode: CheckoutPaymentMode,
  upiApps: RazorpayUpiAppCode[] = []
) {
  const options = JSON.stringify(buildCheckoutOptions(order, prefill, mode, upiApps)).replace(/</g, "\\u003c");
  const pendingCopy =
    mode === "upi_qr"
      ? "Scan the Razorpay QR with your UPI app. Keep this screen open until payment completes."
      : "Opening your UPI app through Razorpay Checkout.";
  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1" /></head>
<body style="margin:0;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;background:#fff;color:#171C26;">
<div style="padding:20px;">
  <p style="margin:0 0 8px;font-size:14px;color:#667085;">${htmlValue(pendingCopy)}</p>
  <p style="margin:0;font-size:13px;color:#667085;">Order ${htmlValue(order.orderId)} · ${htmlValue(formatInr(order.amount))}</p>
</div>
<script src="https://checkout.razorpay.com/v1/checkout.js"></script>
<script>
var options = ${options};
options.handler = function (response) {
  window.ReactNativeWebView.postMessage(JSON.stringify({
    type: "success",
    razorpayOrderId: response.razorpay_order_id,
    razorpayPaymentId: response.razorpay_payment_id,
    razorpaySignature: response.razorpay_signature
  }));
};
options.modal = { ondismiss: function () { window.ReactNativeWebView.postMessage(JSON.stringify({ type: "dismissed" })); } };
try { new Razorpay(options).open(); }
catch (error) { window.ReactNativeWebView.postMessage(JSON.stringify({ type: "failed", message: "Razorpay Checkout could not open." })); }
</script>
</body></html>`;
}

export function RazorpayCheckout({
  order,
  prefill,
  mode,
  upiApps = [],
  statusLabel = "Payment pending",
  onEvent,
  onPollStatus,
}: {
  order: PaymentOrder;
  prefill: CheckoutPrefill;
  mode: CheckoutPaymentMode;
  upiApps?: RazorpayUpiAppCode[];
  statusLabel?: string;
  onEvent: (event: CheckoutEvent) => void;
  /** Optional booking-status poller (used for QR / webhook confirmation). */
  onPollStatus?: () => Promise<"pending" | "paid" | "failed" | "expired">;
}) {
  const closed = useRef(false);
  const attempts = useRef(0);

  function emit(event: CheckoutEvent) {
    if (closed.current) return;
    closed.current = true;
    onEvent(event);
  }

  useEffect(() => {
    if (!onPollStatus) return;
    const timer = setInterval(() => {
      if (closed.current) return;
      attempts.current += 1;
      if (attempts.current > QR_POLL_MAX_ATTEMPTS) {
        clearInterval(timer);
        return;
      }
      void onPollStatus().then((status) => {
        if (status === "paid") emit({ type: "pending_confirmed" });
        if (status === "failed" || status === "expired") {
          emit({
            type: "failed",
            message:
              status === "expired"
                ? "This reservation expired before payment completed."
                : "Payment failed. Your booking is still unpaid.",
          });
        }
      });
    }, QR_POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [onPollStatus, order.orderId]);

  function onMessage(event: WebViewMessageEvent) {
    try {
      const payload = JSON.parse(event.nativeEvent.data) as CheckoutEvent;
      if (payload.type === "success" && "razorpayOrderId" in payload && payload.razorpayOrderId && payload.razorpayPaymentId && payload.razorpaySignature) {
        emit(payload);
      } else if (payload.type === "dismissed") emit({ type: "dismissed" });
      else emit({ type: "failed", message: "message" in payload ? payload.message : "Payment could not be completed." });
    } catch {
      emit({ type: "failed", message: "Payment could not be completed." });
    }
  }

  function handleNavigation(request: WebViewNavigation | { url: string }) {
    const url = request.url;
    if (!url || url === "about:blank" || url.startsWith("http://") || url.startsWith("https://") || url.startsWith("data:")) {
      return true;
    }
    if (isUpiDeepLink(url)) {
      void Linking.openURL(url).catch(() => {
        emit({ type: "failed", message: "The selected UPI app could not be opened." });
      });
      return false;
    }
    return true;
  }

  return (
    <Modal animationType="slide" onRequestClose={() => emit({ type: "dismissed" })}>
      <View style={styles.fill}>
        <View style={styles.banner}>
          <Text style={styles.bannerTitle}>{mode === "upi_qr" ? "Pay using QR code" : "Pay using UPI app"}</Text>
          <Text style={styles.bannerMeta}>
            {formatInr(order.amount)} · {statusLabel}
          </Text>
          <Text style={styles.bannerOrder} numberOfLines={1}>
            Order {order.orderId}
          </Text>
        </View>
        <WebView
          originWhitelist={["*"]}
          source={{ html: checkoutDocument(order, prefill, mode, upiApps) }}
          onMessage={onMessage}
          onError={() => emit({ type: "failed", message: "Razorpay Checkout could not open." })}
          setSupportMultipleWindows
          onShouldStartLoadWithRequest={handleNavigation}
          onOpenWindow={(event) => {
            const target = event.nativeEvent.targetUrl;
            if (target && isUpiDeepLink(target)) {
              void Linking.openURL(target).catch(() => {
                emit({ type: "failed", message: "The selected UPI app could not be opened." });
              });
            }
          }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.white },
  banner: {
    paddingHorizontal: layout.screen,
    paddingTop: layout.gap,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 4,
  },
  bannerTitle: { color: colors.charcoal, fontFamily: fonts.semibold, fontSize: 18, lineHeight: 24 },
  bannerMeta: { color: colors.blue, fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  bannerOrder: { color: colors.muted, fontFamily: fonts.regular, fontSize: 12, lineHeight: 16 },
});
