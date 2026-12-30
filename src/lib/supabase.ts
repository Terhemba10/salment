// The publishable key is meant to be public. Row-level security in the database is what
// keeps each account's records private.
import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(
  "https://xkfcwdczdgzipysoawht.supabase.co",
  "sb_publishable_reM7tBwvVP017uhHtTqFog_G1Br6DFK",
);
