import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface PageContainerProps {
  title?: string;
  breadcrumbs?: BreadcrumbItem[];
  children: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

/**
 * Page container (design-direction section 3.5): 24 px page edge (16 below 640 px), content
 * capped at 1600, left-aligned, groups 16 apart, title 24 / 500 with the primary action on
 * the same row. `min-w-0` keeps wide children (tables) from widening the page.
 */
export function PageContainer({
  title,
  breadcrumbs,
  children,
  actions,
  className = "",
}: PageContainerProps) {
  return (
    <div
      className={cn(
        "mx-auto flex w-full min-w-0 max-w-400 flex-col gap-4 p-4 sm:p-6",
        className,
      )}
    >
      {/* Breadcrumbs */}
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-1 text-sm text-text-2">
            {breadcrumbs.map((crumb, index) => (
              <li key={index} className="flex items-center gap-1">
                {index > 0 && (
                  <ChevronRight
                    aria-hidden="true"
                    strokeWidth={1.5}
                    className="size-4 shrink-0 text-text-3"
                  />
                )}
                {crumb.href ? (
                  <Link
                    href={crumb.href}
                    className="rounded-sm transition-colors duration-(--dur-hover) ease-ui hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span aria-current="page" className="font-medium text-text">
                    {crumb.label}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>
      )}

      {/* Title + actions row */}
      {(title ?? actions) && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          {title && (
            <h2 className="min-w-0 text-2xl font-medium text-text">{title}</h2>
          )}
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
      )}

      {/* Page content */}
      {children}
    </div>
  );
}
