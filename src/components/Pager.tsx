"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** Shown only when a list has more than one page. */
export default function Pager({ page, pages, total, go }: { page: number; pages: number; total: number; go: (page: number) => void }) {
  if (pages < 2) return null;
  return (
    <nav className="row pager" aria-label="Pages">
      <button disabled={page === 0} onClick={() => go(page - 1)}>
        <ChevronLeft aria-hidden />
        Previous
      </button>
      <span className="muted">
        Page {page + 1} of {pages} · {total} in all
      </span>
      <button disabled={page >= pages - 1} onClick={() => go(page + 1)}>
        Next
        <ChevronRight aria-hidden />
      </button>
    </nav>
  );
}
