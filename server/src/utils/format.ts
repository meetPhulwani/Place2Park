/** Marketplace display timezone (India). Avoids host-local clock skew in emails. */
export const DISPLAY_TIME_ZONE = "Asia/Kolkata";

const dateOpts: Intl.DateTimeFormatOptions = {
  timeZone: DISPLAY_TIME_ZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
};

const timeOpts: Intl.DateTimeFormatOptions = {
  timeZone: DISPLAY_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
};

export function formatDateTime(d: Date | string) {
  const date = new Date(d);
  const day = date.toLocaleDateString("en-IN", dateOpts);
  const time = date.toLocaleTimeString("en-IN", timeOpts);
  return `${day}, ${time}`;
}

export function formatBookingDate(d: Date | string) {
  return new Date(d).toLocaleDateString("en-IN", {
    ...dateOpts,
    year: "numeric",
  });
}

export function formatBookingTime(d: Date | string) {
  return new Date(d).toLocaleTimeString("en-IN", timeOpts);
}

/** Formats paise as an INR display string for email templates. */
export function formatMoneyInr(paise: number) {
  const rupees = (Number(paise) || 0) / 100;
  return `₹${rupees.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}
