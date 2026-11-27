/**
 * Account-role migration: DRIVER → SEEKER, HOST → PROVIDER.
 * ADMIN unchanged. BOTH / ALL_ROUNDER must already be zero.
 *
 * Usage:
 *   node ./scripts/migrate-account-roles.mjs           # dry-run (default)
 *   node ./scripts/migrate-account-roles.mjs --execute # writes (requires approval)
 *
 * Never deletes users or related records. Idempotent.
 */
import "dotenv/config";
import mongoose from "mongoose";

const execute = process.argv.includes("--execute");

function countByRole(rows) {
  const map = Object.create(null);
  for (const row of rows) map[row._id ?? "null"] = row.count;
  return map;
}

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("MONGODB_URI is required.");
    process.exit(1);
  }
  const dbName = process.env.MONGODB_DB;
  await mongoose.connect(uri, dbName ? { dbName } : undefined);
  const users = mongoose.connection.collection("users");
  const spaces = mongoose.connection.collection("parkingspaces");
  const bookings = mongoose.connection.collection("bookings");

  const before = countByRole(
    await users.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }, { $sort: { _id: 1 } }]).toArray()
  );
  console.log("[migrate-account-roles] mode:", execute ? "EXECUTE" : "DRY-RUN");
  console.log("[migrate-account-roles] role distribution before:", before);

  const both = (before.BOTH || 0) + (before.ALL_ROUNDER || 0);
  if (both > 0) {
    console.error(`[migrate-account-roles] Refusing: found ${both} BOTH/ALL_ROUNDER account(s). Resolve or delete them first.`);
    await mongoose.disconnect();
    process.exit(2);
  }

  const driverCount = before.DRIVER || 0;
  const hostCount = before.HOST || 0;
  console.log(`[migrate-account-roles] would convert DRIVER→SEEKER: ${driverCount}`);
  console.log(`[migrate-account-roles] would convert HOST→PROVIDER: ${hostCount}`);
  console.log(`[migrate-account-roles] ADMIN left unchanged: ${before.ADMIN || 0}`);
  console.log(`[migrate-account-roles] already SEEKER: ${before.SEEKER || 0}, PROVIDER: ${before.PROVIDER || 0}`);

  // Orphan report only (no deletes).
  const spaceHostIds = await spaces.distinct("hostId");
  const validObjectIds = (ids) =>
    ids.filter((id) => {
      try {
        return Boolean(id) && mongoose.Types.ObjectId.isValid(String(id));
      } catch {
        return false;
      }
    });
  const bookingUserIds = validObjectIds(await bookings.distinct("userId"));
  const bookingHostIds = validObjectIds(await bookings.distinct("hostId"));
  const spaceHosts = validObjectIds(spaceHostIds);
  const referenced = [...new Set([...spaceHosts, ...bookingUserIds, ...bookingHostIds].map(String))];
  const existing = new Set(
    referenced.length === 0
      ? []
      : (
          await users
            .find({ _id: { $in: referenced.map((id) => new mongoose.Types.ObjectId(id)) } })
            .project({ _id: 1 })
            .toArray()
        ).map((u) => String(u._id))
  );
  const orphanHostSpaces = spaceHosts.filter((id) => !existing.has(String(id))).length;
  const orphanBookingUsers = bookingUserIds.filter((id) => !existing.has(String(id))).length;
  const orphanBookingHosts = bookingHostIds.filter((id) => !existing.has(String(id))).length;
  console.log("[migrate-account-roles] orphan report (read-only):", {
    listingsWithMissingHost: orphanHostSpaces,
    bookingsWithMissingUser: orphanBookingUsers,
    bookingsWithMissingHost: orphanBookingHosts,
  });

  if (!execute) {
    console.log("[migrate-account-roles] Dry-run complete. Re-run with --execute after approval.");
    await mongoose.disconnect();
    return;
  }

  const drivers = await users.updateMany({ role: "DRIVER" }, { $set: { role: "SEEKER" } });
  const hosts = await users.updateMany({ role: "HOST" }, { $set: { role: "PROVIDER" } });
  console.log("[migrate-account-roles] modified DRIVER→SEEKER:", drivers.modifiedCount, "matched:", drivers.matchedCount);
  console.log("[migrate-account-roles] modified HOST→PROVIDER:", hosts.modifiedCount, "matched:", hosts.matchedCount);

  const after = countByRole(
    await users.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }, { $sort: { _id: 1 } }]).toArray()
  );
  console.log("[migrate-account-roles] role distribution after:", after);
  if ((after.DRIVER || 0) > 0 || (after.HOST || 0) > 0 || (after.BOTH || 0) > 0) {
    console.error("[migrate-account-roles] Legacy account roles still present after execute.");
    await mongoose.disconnect();
    process.exit(3);
  }
  await mongoose.disconnect();
  console.log("[migrate-account-roles] Done.");
}

main().catch(async (err) => {
  console.error(err);
  try {
    await mongoose.disconnect();
  } catch {
    /* ignore */
  }
  process.exit(1);
});
