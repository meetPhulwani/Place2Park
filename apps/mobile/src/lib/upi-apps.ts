/** Razorpay Standard Checkout UPI app codes. */
export type RazorpayUpiAppCode = "google_pay" | "phonepe" | "paytm" | "bhim";

export type UpiAppId = RazorpayUpiAppCode;

export type UpiAppDescriptor = {
  id: UpiAppId;
  label: string;
  /** Schemes used with Linking.canOpenURL to detect installation. */
  schemes: string[];
  razorpayCode: RazorpayUpiAppCode;
  /** Preferred default when installed. */
  preferredDefault?: boolean;
};

/** Catalog shown in the payment sheet. Detection filters to installed apps. */
export const UPI_APP_CATALOG: UpiAppDescriptor[] = [
  {
    id: "google_pay",
    label: "Google Pay",
    schemes: ["tez://", "gpay://"],
    razorpayCode: "google_pay",
    preferredDefault: true,
  },
  {
    id: "phonepe",
    label: "PhonePe",
    schemes: ["phonepe://"],
    razorpayCode: "phonepe",
  },
  {
    id: "paytm",
    label: "Paytm",
    schemes: ["paytmmp://", "paytm://"],
    razorpayCode: "paytm",
  },
  {
    id: "bhim",
    label: "BHIM",
    schemes: ["bhim://"],
    razorpayCode: "bhim",
  },
];

export type UpiAvailability = {
  installed: UpiAppDescriptor[];
  selectedId: UpiAppId | null;
  message: string | null;
  /** True when this platform can attempt UPI intent via deep links. */
  intentSupported: boolean;
};

export function platformSupportsUpiIntent(platform: string): boolean {
  // Razorpay UPI Intent in WebView is reliable on Android with deep-link handoff.
  // iOS is Collect/QR oriented; do not claim full intent app switching.
  return platform === "android";
}

/** Pick Google Pay when installed; otherwise first installed app. */
export function pickDefaultUpiApp(installed: UpiAppDescriptor[]): UpiAppId | null {
  if (installed.length === 0) return null;
  const preferred = installed.find((app) => app.preferredDefault);
  return (preferred ?? installed[0])!.id;
}

export async function detectInstalledUpiApps(
  canOpenURL: (url: string) => Promise<boolean>,
  platform: string
): Promise<UpiAvailability> {
  const intentSupported = platformSupportsUpiIntent(platform);
  if (!intentSupported) {
    return {
      installed: [],
      selectedId: null,
      message: "On iOS, use Pay using QR code. UPI app switching is available on Android.",
      intentSupported: false,
    };
  }

  const installed: UpiAppDescriptor[] = [];
  for (const app of UPI_APP_CATALOG) {
    let available = false;
    for (const scheme of app.schemes) {
      try {
        if (await canOpenURL(scheme)) {
          available = true;
          break;
        }
      } catch {
        // Some devices throw for unknown schemes — treat as not installed.
      }
    }
    if (available) installed.push(app);
  }

  const selectedId = pickDefaultUpiApp(installed);
  let message: string | null = null;
  if (installed.length === 0) {
    message = "No supported UPI apps were found. Install Google Pay, PhonePe, or Paytm, or pay using a QR code.";
  } else if (!installed.some((app) => app.id === "google_pay")) {
    message = "Google Pay is not installed. Another supported UPI app is selected.";
  }

  return { installed, selectedId, message, intentSupported: true };
}

export function razorpayAppsForSelection(
  installed: UpiAppDescriptor[],
  selectedId: UpiAppId | null
): RazorpayUpiAppCode[] {
  if (!selectedId) return installed.map((app) => app.razorpayCode);
  const selected = installed.find((app) => app.id === selectedId);
  const rest = installed.filter((app) => app.id !== selectedId).map((app) => app.razorpayCode);
  return selected ? [selected.razorpayCode, ...rest] : rest;
}

/** Deep links Razorpay may open from Checkout WebView for UPI intent. */
export function isUpiDeepLink(url: string): boolean {
  return /^(upi|tez|gpay|phonepe|paytmmp|paytm|bhim):/i.test(String(url ?? "").trim());
}
