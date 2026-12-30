import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import Shell from "@/components/Shell";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

const font = Plus_Jakarta_Sans({ subsets: ["latin", "latin-ext"], variable: "--font", display: "swap" });

export const metadata: Metadata = {
  title: "Salment — sales CRM with an AI agent",
  description: "A small sales CRM with an AI agent. Sign in to keep your records in your own private account.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The script below may set data-theme before React starts, which is expected.
    <html lang="en" className={font.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
