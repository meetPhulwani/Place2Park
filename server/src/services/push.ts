import { User } from "../models/index.js";
import { ApiError } from "../middleware/error.js";

const PRIVATE_KEYS = new Set([
  "accessCode",
  "address",
  "instructions",
  "accessInstructions",
  "vehiclePlate",
  "accountNumber",
  "signature",
  "orderId",
  "paymentId",
  "razorpaySignature",
]);

/** Push payloads stay limited to short public identifiers. */
export function publicPushData(data: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(data)) {
    if (PRIVATE_KEYS.has(key)) continue;
    if (typeof value === "string" && value.length > 0 && value.length <= 80) out[key] = value;
    else if (typeof value === "number" || typeof value === "boolean") out[key] = String(value);
  }
  return out;
}

export async function savePushToken(userId: string, token: string, platform: "android" | "ios") {
  const user = await User.findById(userId).select("pushTokens");
  if (!user) throw new ApiError(404, "Account not found.");
  const current = (user.pushTokens ?? []).map((row) => ({
    token: row.token,
    platform: row.platform,
    updatedAt: row.updatedAt,
  }));
  const next = [{ token, platform, updatedAt: new Date() }, ...current.filter((row) => row.token !== token)].slice(0, 5);
  await User.updateOne({ _id: userId }, { $set: { pushTokens: next } });
  return { registered: true };
}

export async function sendExpoPushes(
  tokens: { token?: string }[] | undefined,
  title: string,
  body: string,
  data: Record<string, string>
) {
  const to = (tokens ?? []).map((row) => row.token).filter((token): token is string => Boolean(token));
  if (!to.length) return;
  const headers: Record<string, string> = { Accept: "application/json", "Content-Type": "application/json" };
  const accessToken = process.env.EXPO_ACCESS_TOKEN?.trim();
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  try {
    await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers,
      body: JSON.stringify(to.map((token) => ({ to: token, title, body, data, sound: "default" }))),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}
