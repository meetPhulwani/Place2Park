import * as React from "react";
import { consoleApi, errorMessage } from "@/services/console-api";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toaster";

export function ListingModeration({
  spaceId,
  status,
  onChanged,
  confirmApprove = false,
}: {
  spaceId: string;
  status: string;
  onChanged: () => void;
  /** When true, Approve asks for confirmation first (review screen). */
  confirmApprove?: boolean;
}) {
  const [busy, setBusy] = React.useState(false);
  const [rejectOpen, setRejectOpen] = React.useState(false);
  const [approveOpen, setApproveOpen] = React.useState(false);
  const [reason, setReason] = React.useState("");

  async function act(action: "approve" | "reject" | "hide" | "unhide", msg: string, rejectReason?: string) {
    setBusy(true);
    try {
      await consoleApi.post(`/listings/${spaceId}/moderate`, {
        action,
        ...(action === "reject" ? { reason: rejectReason } : {}),
      });
      toast.success(msg);
      setRejectOpen(false);
      setApproveOpen(false);
      setReason("");
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e, "Action failed."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="flex flex-col items-end gap-2"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="flex flex-wrap items-center justify-end gap-2">
        {status === "PENDING_REVIEW" && (
          <>
            <Button
              size="sm"
              disabled={busy}
              onClick={() => (confirmApprove ? setApproveOpen(true) : void act("approve", "Listing approved and live."))}
            >
              Approve
            </Button>
            <Button
              variant="danger-outline"
              size="sm"
              disabled={busy}
              onClick={() => setRejectOpen((open) => !open)}
            >
              Reject
            </Button>
          </>
        )}
        {(status === "ACTIVE" || status === "VERIFIED") && (
          <Button
            variant="danger-outline"
            size="sm"
            disabled={busy}
            onClick={() => act("hide", "Listing hidden from search.")}
          >
            Hide
          </Button>
        )}
        {status === "HIDDEN" && (
          <Button
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() => act("unhide", "Listing restored.")}
          >
            Unhide
          </Button>
        )}
        {status === "REJECTED" && (
          <Button
            size="sm"
            disabled={busy}
            onClick={() => (confirmApprove ? setApproveOpen(true) : void act("approve", "Listing approved and live."))}
          >
            Approve
          </Button>
        )}
      </div>
      {rejectOpen ? (
        <div className="w-full max-w-sm space-y-2 rounded-xl border border-slate-200 bg-white p-3">
          <label className="block text-xs font-semibold text-slate-700" htmlFor={`reject-${spaceId}`}>
            Rejection reason
          </label>
          <textarea
            id={`reject-${spaceId}`}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            maxLength={500}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-500"
            placeholder="Tell the host what to fix before resubmitting."
          />
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setRejectOpen(false);
                setReason("");
              }}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              variant="danger-outline"
              disabled={busy || reason.trim().length < 3}
              onClick={() => act("reject", "Listing rejected.", reason.trim())}
            >
              Confirm reject
            </Button>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={approveOpen}
        onClose={() => setApproveOpen(false)}
        onConfirm={() => act("approve", "Listing approved and live.")}
        title="Approve this listing?"
        description="The listing will become verified and visible to seekers in search."
        confirmLabel="Approve listing"
        loading={busy}
      />
    </div>
  );
}
