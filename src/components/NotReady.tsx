"use client";
import { useAccount } from "@/lib/store";

/** Signed-in accounts cannot save the newer records until the database has been updated. */
export default function NotReady() {
  const { userId, extras } = useAccount();
  if (!userId || extras) return null;
  return (
    <p className="notice" role="status">
      Your account cannot save these yet: the database needs an update (supabase/3_more_records.sql). Your other records are not affected.
    </p>
  );
}
