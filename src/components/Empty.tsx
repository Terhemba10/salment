import type { LucideIcon } from "lucide-react";

/** What an empty screen says: an icon and one line on what to do. */
export default function Empty({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <p className="empty muted">
      <Icon aria-hidden />
      <span>{children}</span>
    </p>
  );
}
