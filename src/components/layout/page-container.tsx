import React from "react";
import Link from "next/link";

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

export function PageContainer({
  title,
  breadcrumbs,
  children,
  actions,
  className = "",
}: PageContainerProps) {
  return (
    <div
      className={[
        "flex flex-col gap-4 p-6 w-full max-w-screen-2xl mx-auto",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* Breadcrumbs */}
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-1 text-sm text-gray-500">
            {breadcrumbs.map((crumb, index) => (
              <li key={index} className="flex items-center gap-1">
                {index > 0 && (
                  <span aria-hidden="true" className="text-gray-300">
                    /
                  </span>
                )}
                {crumb.href ? (
                  <Link
                    href={crumb.href}
                    className="hover:text-gray-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary-500 rounded"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span
                    aria-current="page"
                    className="font-medium text-gray-900"
                  >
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
        <div className="flex items-center justify-between gap-4">
          {title && (
            <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
          )}
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
      )}

      {/* Page content */}
      {children}
    </div>
  );
}
