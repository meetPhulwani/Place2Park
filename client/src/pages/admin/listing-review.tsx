import * as React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { ListingModeration } from "@/components/listing-moderation";
import { SpaceStatusBadge, Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { consoleApi, errorMessage } from "@/services/console-api";
import { formatDate, formatINR } from "@/lib/utils";

type HostInfo = {
  id?: string;
  name?: string;
  email?: string;
  phone?: string;
  hostVerified?: boolean;
  status?: string;
  role?: string;
} | null;

type ReviewListing = {
  id: string;
  title: string;
  description?: string;
  status: string;
  verified?: boolean;
  rejectionReason?: string;
  createdAt?: string;
  updatedAt?: string;
  address?: string;
  area?: string;
  city?: string;
  locality?: string;
  state?: string;
  pincode?: string;
  latitude?: number;
  longitude?: number;
  propertyType?: string;
  spaceType?: string;
  level?: string;
  vehicleTypes?: string;
  covered?: boolean;
  evCharging?: boolean;
  cctv?: boolean;
  securityGuard?: boolean;
  gated?: boolean;
  lengthFt?: number;
  widthFt?: number;
  heightFt?: number;
  pricePerHour: number;
  accessInstructions?: string;
  availability?: { dayOfWeek: number; startMinute: number; endMinute: number }[];
  images?: { url?: string; alt?: string }[];
  hostId?: HostInfo;
  openReports?: number;
  reviewedAt?: string;
  reviewedByAdminEmail?: string;
};

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function labelType(value?: string) {
  return (value || "").split("_").join(" ") || "—";
}

function vehicleLabel(raw?: string) {
  const parts = (raw || "")
    .split(",")
    .map((item) => item.trim())
    .filter((item): item is "CAR" | "BIKE" => item === "CAR" || item === "BIKE");
  const hasCar = parts.includes("CAR");
  const hasBike = parts.includes("BIKE");
  if (hasCar && hasBike) return "Both (Car + Scooty / Bike)";
  if (hasBike) return "Scooty / Bike";
  if (hasCar) return "Car";
  return "—";
}

function clock(total: number) {
  const hour = Math.floor(total / 60);
  const minute = total % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function amenityList(listing: ReviewListing) {
  const rows: string[] = [];
  if (listing.covered) rows.push("Covered");
  if (listing.evCharging) rows.push("EV charging");
  if (listing.cctv) rows.push("CCTV");
  if (listing.securityGuard) rows.push("Security guard");
  if (listing.gated) rows.push("Gated");
  return rows;
}

export default function AdminListingReviewPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [listing, setListing] = React.useState<ReviewListing | null>(null);
  const [error, setError] = React.useState("");
  const [preview, setPreview] = React.useState<string | null>(null);

  const load = React.useCallback(() => {
    if (!/^[a-fA-F0-9]{24}$/.test(id)) {
      setError("Invalid listing id.");
      setListing(null);
      return;
    }
    setError("");
    consoleApi
      .get(`/listings/${id}`)
      .then(({ data }) => setListing(data.data.listing as ReviewListing))
      .catch((err) => {
        setListing(null);
        setError(errorMessage(err, "Listing could not be loaded."));
      });
  }, [id]);

  React.useEffect(() => {
    document.title = "Review listing — Admin · Place2Park";
    load();
  }, [load]);

  React.useEffect(() => {
    if (!preview) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreview(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [preview]);

  function afterModerate() {
    // Refresh queue after approve/reject; do not auto-approve on load failure.
    window.setTimeout(() => navigate("/listings?status=PENDING_REVIEW"), 600);
  }

  if (error) {
    return (
      <div className="space-y-4 animate-fade-in">
        <Link to="/listings?status=PENDING_REVIEW" className="inline-flex items-center gap-2 text-sm font-medium text-brand-700">
          <ArrowLeft className="size-4" aria-hidden />
          Back to listings
        </Link>
        <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </p>
        <Button variant="secondary" onClick={load}>
          Retry
        </Button>
      </div>
    );
  }

  if (!listing) return <Skeleton className="h-80 rounded-2xl" />;

  const amenities = amenityList(listing);
  const host = listing.hostId && typeof listing.hostId === "object" ? listing.hostId : null;
  const mapsHref =
    typeof listing.latitude === "number" && typeof listing.longitude === "number"
      ? `https://www.google.com/maps?q=${listing.latitude},${listing.longitude}`
      : null;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <Link to="/listings?status=PENDING_REVIEW" className="inline-flex items-center gap-2 text-sm font-medium text-brand-700">
            <ArrowLeft className="size-4" aria-hidden />
            Back to listings
          </Link>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#0251B0]">Listing review</p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#111827]">{listing.title}</h1>
          <div className="flex flex-wrap items-center gap-2">
            <SpaceStatusBadge status={listing.status} />
            {listing.verified ? <Badge variant="brand">Verified</Badge> : null}
            {listing.openReports ? <Badge variant="danger">{listing.openReports} open reports</Badge> : null}
          </div>
          <p className="text-sm text-slate-500">
            ID {listing.id}
            {listing.createdAt ? ` · Submitted ${formatDate(listing.createdAt)}` : ""}
            {listing.updatedAt ? ` · Updated ${formatDate(listing.updatedAt)}` : ""}
          </p>
          {listing.status === "REJECTED" && listing.rejectionReason ? (
            <p className="text-sm text-red-700">Rejection reason: {listing.rejectionReason}</p>
          ) : null}
          {listing.reviewedByAdminEmail ? (
            <p className="text-xs text-slate-400">
              Last reviewed by {listing.reviewedByAdminEmail}
              {listing.reviewedAt ? ` · ${formatDate(listing.reviewedAt)}` : ""}
            </p>
          ) : null}
        </div>
        <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
          <ListingModeration
            spaceId={listing.id}
            status={listing.status}
            confirmApprove
            onChanged={afterModerate}
          />
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">Photos</h2>
        {listing.images?.length ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {listing.images.map((image, index) =>
              image.url ? (
                <button
                  key={`${image.url}-${index}`}
                  type="button"
                  className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                  onClick={() => setPreview(image.url!)}
                >
                  <img
                    src={image.url}
                    alt={image.alt || `${listing.title} photo ${index + 1}`}
                    className="aspect-square w-full object-cover"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = "none";
                    }}
                  />
                </button>
              ) : null
            )}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500">
            No photos uploaded for this listing.
          </p>
        )}
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="glass space-y-2 rounded-2xl p-4">
          <h2 className="text-sm font-semibold text-slate-900">Location</h2>
          <p className="text-sm text-slate-700">{listing.address || "—"}</p>
          <p className="text-sm text-slate-500">
            {[listing.locality || listing.area, listing.city, listing.state, listing.pincode].filter(Boolean).join(", ")}
          </p>
          {typeof listing.latitude === "number" && typeof listing.longitude === "number" ? (
            <p className="text-xs text-slate-400">
              {listing.latitude.toFixed(5)}, {listing.longitude.toFixed(5)}
              {mapsHref ? (
                <>
                  {" · "}
                  <a href={mapsHref} target="_blank" rel="noreferrer" className="font-medium text-brand-700">
                    Open map
                  </a>
                </>
              ) : null}
            </p>
          ) : null}
        </div>

        <div className="glass space-y-2 rounded-2xl p-4">
          <h2 className="text-sm font-semibold text-slate-900">Host</h2>
          <p className="text-sm text-slate-700">{host?.name || "—"}</p>
          <p className="text-sm text-slate-500">{host?.email || "—"}</p>
          {host?.phone ? <p className="text-sm text-slate-500">{host.phone}</p> : null}
          <p className="text-xs text-slate-400">
            {host?.hostVerified ? "Host verified" : "Host not verified"}
            {host?.role ? ` · ${host.role}` : ""}
            {host?.status ? ` · ${host.status}` : ""}
          </p>
        </div>
      </section>

      {listing.status !== "PENDING_REVIEW" && listing.status !== "REJECTED" ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          This listing is no longer pending verification ({listing.status.replace("_", " ").toLowerCase()}).
          Approve / Reject are unavailable.
        </p>
      ) : null}

      <section className="glass space-y-3 rounded-2xl p-4">
        <h2 className="text-sm font-semibold text-slate-900">Parking information</h2>
        <dl className="grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-400">Parking type</dt>
            <dd className="text-sm text-slate-800">{labelType(listing.propertyType)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-400">Space / level</dt>
            <dd className="text-sm text-slate-800">
              {labelType(listing.spaceType)} · {labelType(listing.level)}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-400">Vehicle compatibility</dt>
            <dd className="text-sm text-slate-800">{vehicleLabel(listing.vehicleTypes)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-400">Price</dt>
            <dd className="text-sm text-slate-800">{formatINR(listing.pricePerHour)}/hr</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-400">Dimensions</dt>
            <dd className="text-sm text-slate-800">
              {[listing.lengthFt, listing.widthFt, listing.heightFt].some((n) => typeof n === "number")
                ? `${listing.lengthFt ?? "—"} × ${listing.widthFt ?? "—"} × ${listing.heightFt ?? "—"} ft`
                : "Not provided"}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-400">Amenities</dt>
            <dd className="text-sm text-slate-800">{amenities.length ? amenities.join(", ") : "None listed"}</dd>
          </div>
        </dl>
        {listing.description ? <p className="text-sm text-slate-600">{listing.description}</p> : null}
        {listing.accessInstructions ? (
          <p className="text-sm text-slate-600">
            <span className="font-medium text-slate-800">Access: </span>
            {listing.accessInstructions}
          </p>
        ) : null}
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Availability</h3>
          {listing.availability?.length ? (
            <ul className="mt-1 space-y-1 text-sm text-slate-700">
              {listing.availability.map((window, index) => (
                <li key={`${window.dayOfWeek}-${window.startMinute}-${index}`}>
                  {DAYS[window.dayOfWeek] ?? "Day"} {clock(window.startMinute)}–{clock(window.endMinute)}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-slate-500">Open all day (no weekly windows set).</p>
          )}
        </div>
      </section>

      {preview ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" role="dialog" aria-modal="true">
          <button
            type="button"
            className="absolute inset-0 cursor-default"
            aria-label="Close photo preview"
            onClick={() => setPreview(null)}
          />
          <img src={preview} alt="Listing photo preview" className="relative z-10 max-h-[85vh] max-w-full rounded-xl object-contain" />
          <Button className="absolute bottom-6 right-6 z-10" variant="secondary" onClick={() => setPreview(null)}>
            Close
          </Button>
        </div>
      ) : null}
    </div>
  );
}
