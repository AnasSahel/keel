"use client";

import * as React from "react";
import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Button } from "./ui/button";
import { cn } from "../lib/utils";

export interface PaginationProps {
  /** 1-indexed current page. */
  page: number;
  /** Items per page. */
  pageSize: number;
  /** Total item count across all pages. */
  total: number;
  onPageChange: (page: number) => void;
  /** Optional — show a page-size selector when provided. */
  onPageSizeChange?: (size: number) => void;
  /** Options surfaced in the size selector. Defaults to [10, 25, 50]. */
  pageSizeOptions?: number[];
  /** Show jump-to-first / jump-to-last buttons. Off by default. */
  showFirstLast?: boolean;
  className?: string;
}

/**
 * Accessible client-side paginator. Always 1-indexed. Does not own any state
 * itself — the parent decides where `page` and `pageSize` come from (local
 * state, URL, server props). See `usePaginationState` for the URL binding.
 */
export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50],
  showFirstLast = false,
  className,
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const clampedPage = Math.min(Math.max(1, page), totalPages);
  const start = total === 0 ? 0 : (clampedPage - 1) * pageSize + 1;
  const end = Math.min(clampedPage * pageSize, total);

  const goTo = (next: number) => {
    const bounded = Math.min(Math.max(1, next), totalPages);
    if (bounded !== clampedPage) onPageChange(bounded);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      goTo(clampedPage - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      goTo(clampedPage + 1);
    } else if (e.key === "Home" && showFirstLast) {
      e.preventDefault();
      goTo(1);
    } else if (e.key === "End" && showFirstLast) {
      e.preventDefault();
      goTo(totalPages);
    }
  };

  return (
    <div
      role="navigation"
      aria-label="Pagination"
      onKeyDown={onKeyDown}
      className={cn(
        "flex items-center justify-between pt-1 text-xs text-muted-foreground",
        className,
      )}
    >
      <span>
        {total === 0 ? (
          "0 of 0"
        ) : (
          <>
            {start}–{end} of {total}
          </>
        )}
      </span>
      <div className="flex items-center gap-1">
        {onPageSizeChange ? (
          <label className="mr-3 inline-flex items-center gap-1.5">
            <span className="font-mono text-[0.65rem] uppercase tracking-wider">
              Per page
            </span>
            <select
              className="h-6 rounded border bg-background px-1 font-mono text-[0.7rem]"
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              aria-label="Items per page"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {showFirstLast ? (
          <Button
            size="xs"
            variant="ghost"
            onClick={() => goTo(1)}
            disabled={clampedPage === 1}
            aria-label="First page"
          >
            <ChevronFirst className="h-3 w-3" aria-hidden />
          </Button>
        ) : null}
        <Button
          size="xs"
          variant="ghost"
          onClick={() => goTo(clampedPage - 1)}
          disabled={clampedPage === 1}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-3 w-3" aria-hidden />
          Prev
        </Button>
        <span
          className="font-mono text-[0.7rem] uppercase tracking-wider"
          aria-current="page"
        >
          page {clampedPage} / {totalPages}
        </span>
        <Button
          size="xs"
          variant="ghost"
          onClick={() => goTo(clampedPage + 1)}
          disabled={clampedPage >= totalPages}
          aria-label="Next page"
        >
          Next
          <ChevronRight className="h-3 w-3" aria-hidden />
        </Button>
        {showFirstLast ? (
          <Button
            size="xs"
            variant="ghost"
            onClick={() => goTo(totalPages)}
            disabled={clampedPage >= totalPages}
            aria-label="Last page"
          >
            <ChevronLast className="h-3 w-3" aria-hidden />
          </Button>
        ) : null}
      </div>
    </div>
  );
}
