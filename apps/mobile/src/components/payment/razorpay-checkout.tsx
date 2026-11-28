import { useRef } from "react";
import { Linking, Modal, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView, type WebViewMessageEvent, type WebViewNavigation } from "react-native-webview";
import type { PaymentOrder } from "../../lib/payments";
import { buildCheckoutOptions, type CheckoutPrefill } from "../../lib/razorpay-checkout-options";
import { isUpiDeepLink } from "../../lib/upi-apps";
import { colors, fonts, layout } from "../../constants/theme";
import { formatInr } from "../../lib/money";

export type CheckoutEvent =
  | { type: "success"; razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string }
  | { type: "dismissed" }
  | { type: "failed"; message: string };

function htmlValue(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);
}

export function checkoutDocument(order: PaymentOrder, prefill: CheckoutPrefill) {
  const options = JSON.stringify(buildCheckoutOptions(order, prefill)).replace(/</g, "\\u003c");
  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1" /></head>
<body style="margin:0;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;background:#fff;color:#171C26;">
<div style="padding:20px;">
  <p style="margin:0 0 8px;font-size:14px;color:#667085;">Opening Razorpay Checkout. Choose any supported payment method.</p>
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
  statusLabel = "Payment pending",
  onEvent,
}: {
  order: PaymentOrder;
  prefill: CheckoutPrefill;
  statusLabel?: string;
  onEvent: (event: CheckoutEvent) => void;
}) {
  const closed = useRef(false);
  const insets = useSafeAreaInsets();

  function emit(event: CheckoutEvent) {
    if (closed.current) return;
    closed.current = true;
    onEvent(event);
  }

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
    <Modal animationType="slide" onRequestClose={() => emit({ type: "dismissed" })} statusBarTranslucent>
      <View style={[styles.fill, { paddingBottom: insets.bottom }]}>
        <View style={[styles.banner, { paddingTop: insets.top + layout.gap }]}>
          <Text style={styles.bannerTitle}>Complete payment</Text>
          <Text style={styles.bannerMeta}>
            {formatInr(order.amount)} · {statusLabel}
          </Text>
          <Text style={styles.bannerOrder} numberOfLines={1}>
            Order {order.orderId}
          </Text>
        </View>
        <WebView
          originWhitelist={["*"]}
          source={{ html: checkoutDocument(order, prefill) }}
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
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 4,
  },
  bannerTitle: { color: colors.charcoal, fontFamily: fonts.semibold, fontSize: 18, lineHeight: 24 },
  bannerMeta: { color: colors.blue, fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  bannerOrder: { color: colors.muted, fontFamily: fonts.regular, fontSize: 12, lineHeight: 16 },
});
