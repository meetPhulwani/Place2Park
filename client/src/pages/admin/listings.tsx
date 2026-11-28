import * as React from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AdminListingPhoto, sortedListingImages } from "@/components/admin-listing-photo";
import { ListingModeration } from "@/components/listing-moderation";
import { SpaceStatusBadge, Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { formatINR, formatDate } from "@/lib/utils";
import { api } from "@/services/console-api";

const STATUSES = ["ALL", "PENDING_REVIEW", "VERIFIED", "ACTIVE", "PAUSED", "REJECTED", "HIDDEN", "DRAFT"];

interface AdminListing {
  id: string;
  title: string;
  area: string;
  city: string;
  status: string;
  verified?: boolean;
  pricePerHour: number;
  propertyType?: string;
  updatedAt: string;
  createdAt?: string;
  rejectionReason?: string;
  images?: { url?: string; alt?: string; sortOrder?: number }[];
  hostId: { name?: string; email?: string } | null;
  openReports: number;
}

export default function AdminListingsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [listings, setListings] = React.useState<AdminListing[] | null>(null);

  const status =
    STATUSES.includes(params.get("status") ?? "") && params.get("status") !== "ALL"
      ? params.get("status")!
      : undefined;

  const load = React.useCallback(() => {
    api
      .get(`/listings${status ? `?status=${status}` : ""}`)
      .then(({ data }) => setListings(data.data.listings))
      .catch(() => setListings([]));
  }, [status]);

  React.useEffect(() => {
    document.title = "Listings — Admin · Place2Park";
    load();
  }, [load]);

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#0251B0]">Inventory</p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#111827]">Listings</h1>
        <p className="mt-1 text-sm text-slate-500">Tap a listing to review details, then approve or reject.</p>
      </div>

      <nav className="flex flex-wrap gap-1.5" aria-label="Filter by status">
        {STATUSES.map((s) => {
          const active = (status ?? "ALL") === s;
          return (
            <button
              key={s}
              onClick={() => setParams(s === "ALL" ? {} : { status: s }, { replace: true })}
              aria-current={active ? "page" : undefined}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors duration-200 ${
                active
                  ? "bg-brand-500 text-white"
                  : "border border-line bg-white text-muted hover:bg-brand-50 hover:text-brand-700"
              }`}
            >
              {s === "ALL" ? "All" : s.replace("_", " ").toLowerCase()}
            </button>
          );
        })}
      </nav>

      <div className="space-y-3">
        {listings === null && <Skeleton className="h-40 rounded-2xl" />}
        {listings?.length === 0 && (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
            No listings with this status.
          </p>
        )}
        {listings?.map((l) => (
          <div
            key={l.id}
            role="link"
            tabIndex={0}
            aria-label={`Review listing ${l.title}`}
            className="glass flex cursor-pointer flex-wrap items-start justify-between gap-4 rounded-2xl p-4 transition-colors hover:bg-white/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
            onClick={() => navigate(`/listings/${l.id}`)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                navigate(`/listings/${l.id}`);
              }
            }}
          >
            <div className="flex min-w-0 flex-1 gap-3">
              {(() => {
                const cover = sortedListingImages(l.images)[0];
                return cover?.url ? (
                  <AdminListingPhoto
                    url={cover.url}
                    alt={cover.alt || l.title}
                    className="hidden h-20 w-20 shrink-0 sm:block"
                  />
                ) : (
                  <div className="hidden h-20 w-20 shrink-0 rounded-xl border border-dashed border-slate-300 bg-slate-50 sm:block" aria-hidden />
                );
              })()}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-[15px] font-semibold text-slate-900">{l.title}</span>
                  <SpaceStatusBadge status={l.status} />
                  {l.verified ? <Badge variant="brand">Verified flag</Badge> : null}
                  {l.openReports > 0 && (
                    <Badge variant="danger">
                      {l.openReports} open report{l.openReports > 1 ? "s" : ""}
                    </Badge>
                  )}
                </div>
                <p className="mt-0.5 text-sm text-slate-500">
                  {l.area}, {l.city} · {formatINR(l.pricePerHour)}/hr
                  {l.propertyType ? ` · ${l.propertyType.split("_").join(" ")}` : ""}
                </p>
                <p className="text-xs text-slate-400">
                  Host: {l.hostId?.name} ({l.hostId?.email})
                  {l.createdAt ? ` · Submitted ${formatDate(l.createdAt)}` : ""} · Updated {formatDate(l.updatedAt)}
                </p>
                {l.status === "REJECTED" && l.rejectionReason ? (
                  <p className="mt-1 text-xs text-red-700">Rejection: {l.rejectionReason}</p>
                ) : null}
                {l.status === "PENDING_REVIEW" ? (
                  <p className="mt-1 text-xs text-amber-800">
                    Awaiting Super Admin approval. Not visible to seekers until approved.
                  </p>
                ) : null}
              </div>
            </div>
            <ListingModeration spaceId={l.id} status={l.status} onChanged={load} />
          </div>
        ))}
      </div>
    </div>
  );
}
