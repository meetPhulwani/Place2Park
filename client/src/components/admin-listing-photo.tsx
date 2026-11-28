import * as React from "react";
import { mediaUrl } from "@/lib/media-url";
import { sortedListingImages } from "@/lib/listing-images";

export { sortedListingImages };

export function AdminListingPhoto({
  url,
  alt,
  className,
  onOpen,
}: {
  url: string;
  alt: string;
  className?: string;
  onOpen?: (resolvedUrl: string) => void;
}) {
  const resolved = mediaUrl(url);
  const [phase, setPhase] = React.useState<"loading" | "ready" | "error">(resolved ? "loading" : "error");

  React.useEffect(() => {
    setPhase(resolved ? "loading" : "error");
  }, [resolved]);

  if (!resolved || phase === "error") {
    return (
      <div
        className={`flex aspect-square items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs font-medium text-slate-400 ${className ?? ""}`}
        aria-label="Photo unavailable"
      >
        No photo
      </div>
    );
  }

  const frameClass = `relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100 ${className ?? ""}`;
  const image = (
    <>
      {phase === "loading" ? <div className="absolute inset-0 animate-pulse bg-slate-200" aria-hidden /> : null}
      <img
        src={resolved}
        alt={alt}
        loading="lazy"
        className={`aspect-square h-full w-full object-cover transition-opacity ${phase === "ready" ? "opacity-100" : "opacity-0"}`}
        onLoad={() => setPhase("ready")}
        onError={() => setPhase("error")}
      />
    </>
  );

  if (onOpen) {
    return (
      <button type="button" className={frameClass} onClick={() => onOpen(resolved)} aria-label={alt}>
        {image}
      </button>
    );
  }

  return (
    <div className={frameClass} aria-hidden={alt ? undefined : true}>
      {image}
    </div>
  );
}
