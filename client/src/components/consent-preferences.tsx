import * as React from "react";
import Link from "@/components/link";
import { api, errorMessage } from "@/services/api";
import { Button } from "@/components/ui/button";

type ConsentStatus = "accepted" | "withdrawn" | "action_required";
type ConsentType = "TERMS" | "PRIVACY";

interface ConsentItem {
  status: ConsentStatus;
  updatedAt: string | null;
}

interface ConsentView {
  terms: ConsentItem;
  privacy: ConsentItem;
  canBook: boolean;
}

const LABELS: Record<ConsentStatus, string> = {
  accepted: "Accepted",
  withdrawn: "Withdrawn",
  action_required: "Action required",
};

function isView(value: unknown): value is ConsentView {
  if (!value || typeof value !== "object") return false;
  const row = value as ConsentView;
  return !!row.terms && !!row.privacy;
}

export function ConsentPreferences() {
  const [view, setView] = React.useState<ConsentView | null>(null);
  const [message, setMessage] = React.useState<string | null>(null);

  async function load() {
    const { data } = await api.get("/account/consent");
    if (isView(data.data)) setView(data.data);
  }

  React.useEffect(() => {
    load().catch((error: unknown) => setMessage(errorMessage(error, "Consent preferences could not be loaded.")));
  }, []);

  async function accept(type: ConsentType) {
    setMessage(null);
    try {
      const { data } = await api.post("/account/consent/accept", { type });
      if (isView(data.data)) setView(data.data);
    } catch (error) {
      setMessage(errorMessage(error, "The acknowledgement could not be saved."));
    }
  }

  async function withdraw(type: ConsentType) {
    const name = type === "TERMS" ? "Terms & Conditions" : "Privacy Policy";
    if (!window.confirm(`Withdraw the ${name} acknowledgement? New bookings stay unavailable until both required documents are accepted again. Your account and booking history stay available.`)) return;
    setMessage(null);
    try {
      const { data } = await api.post("/account/consent/withdraw", { type });
      if (isView(data.data)) setView(data.data);
    } catch (error) {
      setMessage(errorMessage(error, "The acknowledgement could not be withdrawn."));
    }
  }

  return (
    <div id="consent" className="space-y-3 border-t border-line pt-4">
      <h2 className="font-display text-lg font-semibold text-ink">Consent preferences</h2>
      <p className="text-sm text-muted">Both acknowledgements are required before a new booking can be created.</p>
      {message ? <p className="text-sm text-red-700">{message}</p> : null}
      {view ? (
        <>
          <ConsentRow label="Terms & Conditions" href="/terms-and-conditions" item={view.terms} onAccept={() => void accept("TERMS")} onWithdraw={() => void withdraw("TERMS")} />
          <ConsentRow label="Privacy Policy" href="/privacy-policy" item={view.privacy} onAccept={() => void accept("PRIVACY")} onWithdraw={() => void withdraw("PRIVACY")} />
        </>
      ) : null}
    </div>
  );
}

function ConsentRow({
  label,
  href,
  item,
  onAccept,
  onWithdraw,
}: {
  label: string;
  href: string;
  item: ConsentItem;
  onAccept: () => void;
  onWithdraw: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <Link href={href} className="text-sm font-medium text-brand-600">{label}</Link>
        <p className="text-xs text-muted">{LABELS[item.status]}</p>
      </div>
      {item.status === "accepted" ? (
        <Button type="button" variant="secondary" onClick={onWithdraw}>Withdraw</Button>
      ) : (
        <Button type="button" onClick={onAccept}>Accept</Button>
      )}
    </div>
  );
}
