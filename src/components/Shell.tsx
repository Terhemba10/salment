"use client";
import { Building2, CalendarCheck, Handshake, LayoutDashboard, Menu, MessageSquare, Users, CircleUserRound, ChartColumn, ListTodo, Package, FileText, Receipt, Search } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Feature, isOn } from "@/lib/features";
import { useAccount, useDetails } from "@/lib/store";
import { offlineNotice } from "@/lib/write-rules";
import AuthScreen from "./AuthScreen";
import CodeScreen from "./CodeScreen";
import GuestImport from "./GuestImport";
import ThemeSwitch from "./ThemeSwitch";

const PAGES = [
  ["/", "Dashboard", LayoutDashboard],
  ["/search", "Search", Search],
  ["/today", "Today", CalendarCheck],
  ["/tasks", "Tasks", ListTodo],
  ["/deals", "Deals", Handshake],
  ["/customers", "Customers", Building2],
  ["/contacts", "Contacts", Users],
  ["/products", "Products", Package],
  ["/invoices", "Invoices", FileText],
  ["/expenses", "Expenses", Receipt],
  ["/reports", "Reports", ChartColumn],
  ["/agent", "Agent", MessageSquare],
] as const;

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const { known, userId, email, problem, guest, recovering, gate, offline } = useAccount();
  const details = useDetails();
  useEffect(() => {
    // Only in the built app: while developing it would serve old files.
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js");
  }, []);
  if (!known || gate === "checking")
    return (
      <div className="signin">
        <Image src="/logo.svg" alt="Salment is loading" width={72} height={72} priority />
      </div>
    );
  // Before the sign-in and new-password screens: a reset link does not get past two-factor sign-in.
  if (gate !== "open") return <CodeScreen failed={gate === "error"} />;
  // The sign-in screen stands alone, without the menu.
  // A guest sees their Account page, unless a broken email link brought them there with something to say.
  if (recovering || (!userId && (!guest || (path === "/account" && location.hash.includes("error_description"))))) return <AuthScreen />;
  return (
    <div className="shell">
      <header className="topbar">
        <button className="menu" aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}>
          <Menu aria-hidden />
          <span className="sr-only">Menu</span>
        </button>
        <span className="brand">
          <Image src="/logo.svg" alt="" width={32} height={32} />
          Salment
        </span>
      </header>
      <nav id="nav" className={open ? "nav open" : "nav"}>
        <span className="brand">
          <Image src="/logo.svg" alt="" width={32} height={32} />
          Salment
        </span>
        {PAGES.filter(([href]) => (href === "/agent" ? !details?.agentOff : isOn(details, href.slice(1) as Feature))).map(([href, label, Icon]) => (
          <Link key={href} href={href} aria-current={path === href ? "page" : undefined} onClick={() => setOpen(false)}>
            <Icon aria-hidden />
            {label}
          </Link>
        ))}
        <div className="nav-foot">
          <p className="nav-note">{userId ? `Signed in as ${email}` : "Your records are saved only in this browser. Sign in to keep them in your account."}</p>
          <div className="nav-account">
            <Link href="/account" aria-current={path === "/account" ? "page" : undefined} onClick={() => setOpen(false)}>
              {userId ? (
                <span className="avatar small" aria-hidden="true">
                  {email.slice(0, 1).toUpperCase()}
                </span>
              ) : (
                <CircleUserRound aria-hidden />
              )}
              Account
            </Link>
            <ThemeSwitch />
          </div>
        </div>
      </nav>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <main>
        {offline && (
          <p className="notice offline no-print" role="status">
            {offlineNotice(userId)}
          </p>
        )}
        {problem && (
          <p className="error" role="alert">
            {problem}
          </p>
        )}
        <GuestImport />
        {children}
      </main>
    </div>
  );
}
