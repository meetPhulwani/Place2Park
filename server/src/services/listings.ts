import { ApiError } from "../middleware/error.js";
import { env } from "../config/env.js";

export type ListingPublishState = {
  status: "DRAFT" | "PENDING_REVIEW" | "VERIFIED";
  verified: boolean;
};

export type ListingModerationAction = "approve" | "reject" | "hide" | "unhide";

export type ListingModerationPatch = {
  status: "VERIFIED" | "REJECTED" | "HIDDEN";
  verified?: boolean;
  rejectionReason?: string;
  reviewedAt?: Date | null;
  reviewedByAdminId?: string;
  reviewedByAdminEmail?: string;
};

/**
 * Host publish always enters admin review unless an administrator explicitly disables
 * listingsRequireReview in platform settings. NODE_ENV alone must never auto-verify.
 */
export function statusOnPublish(_nodeEnv = env.NODE_ENV, requireReview = true): ListingPublishState {
  if (requireReview) return { status: "PENDING_REVIEW", verified: false };
  return { status: "VERIFIED", verified: true };
}

export async function resolvePublishState(publish: boolean, nodeEnv = env.NODE_ENV): Promise<ListingPublishState> {
  if (!publish) return { status: "DRAFT", verified: false };
  const { PlatformSetting } = await import("../models/PlatformSetting.js");
  const row = await PlatformSetting.findOne({ key: "platform" }).select("listingsRequireReview").lean();
  // Missing setting → require review (safe default). Only an explicit false opts out.
  if (!row) return statusOnPublish(nodeEnv, true);
  return statusOnPublish(nodeEnv, row.listingsRequireReview !== false);
}

/** Sync helper for tests / callers without DB: publish always means pending review. */
export function listingCreateState(publish: boolean, nodeEnv = env.NODE_ENV): ListingPublishState {
  if (!publish) return { status: "DRAFT", verified: false };
  return statusOnPublish(nodeEnv, true);
}

export function applyListingModeration(
  action: string,
  opts: { reason?: string; adminId?: string; adminEmail?: string } = {}
): ListingModerationPatch {
  const reviewedAt = new Date();
  const reviewer = {
    reviewedAt,
    reviewedByAdminId: opts.adminId ?? "",
    reviewedByAdminEmail: opts.adminEmail ?? "",
  };
  if (action === "approve") {
    return {
      status: "VERIFIED",
      verified: true,
      rejectionReason: "",
      ...reviewer,
    };
  }
  if (action === "reject") {
    const reason = (opts.reason ?? "").trim();
    if (reason.length < 3) throw new ApiError(400, "Enter a rejection reason.");
    return {
      status: "REJECTED",
      verified: false,
      rejectionReason: reason.slice(0, 500),
      ...reviewer,
    };
  }
  if (action === "hide") {
    return { status: "HIDDEN", verified: false };
  }
  if (action === "unhide") {
    return {
      status: "VERIFIED",
      verified: true,
      rejectionReason: "",
      ...reviewer,
    };
  }
  throw new ApiError(400, "Invalid action.");
}

/** Clear prior moderation notes when a host resubmits for review. */
export function clearModerationForResubmit(): Pick<
  ListingModerationPatch,
  "rejectionReason" | "reviewedAt" | "reviewedByAdminId" | "reviewedByAdminEmail"
> {
  return {
    rejectionReason: "",
    reviewedAt: null,
    reviewedByAdminId: "",
    reviewedByAdminEmail: "",
  };
}
