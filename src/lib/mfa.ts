// Two-factor sign-in with an authenticator app (Supabase TOTP).
import { supabase } from "./supabase";
import { isNetworkError } from "./write-rules";

export async function verifiedFactors() {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) throw error;
  return data.totp;
}

/** True if the code is current for any of the authenticators. A backup works as well as the first.
 *  Throws when the server cannot be reached, so that a good code is not called wrong. */
export async function checkCode(factorIds: string[], code: string): Promise<boolean> {
  for (const factorId of factorIds) {
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    if (!error) return true;
    if (isNetworkError(error)) throw error;
  }
  return false;
}

/** Whether this session still owes a code. Asks the server, so 2FA turned on elsewhere is noticed. */
export async function codeOwed(): Promise<boolean> {
  const { data: session } = await supabase.auth.getSession();
  if (!session.session) throw new Error("Not signed in");
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel(session.session.access_token);
  if (error) throw error;
  return data.nextLevel === "aal2" && data.currentLevel !== "aal2";
}
