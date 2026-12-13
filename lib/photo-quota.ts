import { createServiceClient } from "@/lib/supabase/server";
import { FREE_PHOTO_LIMIT } from "@/lib/constants";
import { resolveLimits, type ResolvedLimits } from "@/lib/limits";

interface PhotoUsageResult {
  allowed: boolean;
  count: number;
  /** null = unlimited */
  remaining: number | null;
  limit: number | null;
}

/**
 * Atomic check-and-increment for photo analysis quota.
 * Separate bucket from the chat rate-limit so heavy chat users still get photo
 * capacity.
 *
 * The limit is resolved per user rather than compiled in. Throws when usage
 * cannot be counted, like checkAndIncrementUsage.
 *
 * @param limits pass a pre-resolved result to avoid resolving twice in one request
 */
export async function checkAndIncrementPhotoUsage(
  userId: string,
  limits?: ResolvedLimits
): Promise<PhotoUsageResult> {
  const resolved = limits ?? (await resolveLimits(userId));
  const limit = resolved.photo;

  // Restricted/banned users resolve to 0 — short-circuit before touching the
  // counter (same reasoning as the chat bucket).
  if (limit === 0) {
    return { allowed: false, count: 0, remaining: 0, limit: 0 };
  }

  const supabase = await createServiceClient();
  const today = new Date().toISOString().split("T")[0];

  const { data, error } = await supabase.rpc("check_and_increment_photo_usage", {
    p_user_id: userId,
    p_date: today,
    p_limit: limit, // null = unlimited; the SQL function branches on NULL
  });

  if (error) {
    console.error("Photo quota check error (PGRST202 = run scripts/sql/photo-usage.sql):", error.code, error.message);
    throw new Error("Couldn't check your daily photo limit just now. Try again in a moment.");
  }

  const count = data?.count ?? 0;
  const allowed = data?.allowed ?? false;
  return {
    allowed,
    count,
    remaining: limit === null ? null : Math.max(0, limit - count),
    limit,
  };
}

export { FREE_PHOTO_LIMIT };
