/** Crop of the official 1024 mark, matching the website lockup. */
export const MARK_FRAME = { x: 310, y: 303, w: 404, h: 412 } as const;

/** Navbar treatment: icon at 32 and the word at 18. */
export const NAV_MARK_HEIGHT = 32;
export const NAV_WORD_SIZE = 18;

export function lockupMetrics(iconHeight: number) {
  return {
    font: Math.max(14, Math.round(iconHeight * 0.68)),
    gap: Math.max(6, Math.round(iconHeight * 0.2)),
  };
}

export function wordLetterSpacing(fontSize: number) {
  return fontSize * -0.03;
}
