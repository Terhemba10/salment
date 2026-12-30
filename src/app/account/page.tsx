"use client";
import { LogOut } from "lucide-react";
import { useAccount } from "@/lib/store";
import { supabase } from "@/lib/supabase";

// Signed-out visitors never get here: the Shell shows them the sign-in screen instead.
export default function AccountPage() {
  const { email } = useAccount();
  return (
    <>
      <div className="head">
        <h1>Account</h1>
      </div>
      <section className="card auth">
        <p>
          Signed in as <strong>{email}</strong>
        </p>
        <p className="muted">Your customers, contacts, deals and chat history are saved in your account. Only you can see them.</p>
        <button onClick={() => void supabase.auth.signOut({ scope: "local" })}>
          <LogOut aria-hidden />
          Sign out
        </button>
      </section>
    </>
  );
}
