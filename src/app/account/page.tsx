"use client";
import { LogIn, LogOut } from "lucide-react";
import Settings from "@/components/Settings";
import { leaveGuest, useAccount } from "@/lib/store";
import { supabase } from "@/lib/supabase";

export default function AccountPage() {
  const { userId, email } = useAccount();
  return (
    <>
      <div className="head">
        <h1>Account</h1>
      </div>
      <section className="card narrow account">
        {userId ? (
          <>
            <p>
              Signed in as <strong>{email}</strong>
            </p>
            <p className="muted">Your customers, contacts, deals and chat history are saved in your account. Only you can see them.</p>
            <button onClick={() => void supabase.auth.signOut({ scope: "local" })}>
              <LogOut aria-hidden />
              Sign out
            </button>
          </>
        ) : (
          <>
            <p>You are using Salment without an account.</p>
            <p className="muted">Your records are saved only in this browser. Sign in to keep them in your account.</p>
            <button className="primary" onClick={leaveGuest}>
              <LogIn aria-hidden />
              Sign in or create an account
            </button>
          </>
        )}
      </section>
      <Settings />
    </>
  );
}
