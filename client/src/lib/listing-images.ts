/** Sort listing images so the cover (lowest sortOrder) comes first. */
export function sortedListingImages<T extends { url?: string; sortOrder?: number }>(images: T[] | undefined): T[] {
  if (!images?.length) return [];
  return [...images]
    .filter((image) => typeof image.url === "string" && image.url.trim())
    .sort((a, b) => {
      const left = typeof a.sortOrder === "number" && Number.isFinite(a.sortOrder) ? a.sortOrder : Number.POSITIVE_INFINITY;
      const right = typeof b.sortOrder === "number" && Number.isFinite(b.sortOrder) ? b.sortOrder : Number.POSITIVE_INFINITY;
      return left - right;
    });
}
