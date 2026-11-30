import React from "react";
import { cn } from "@/lib/utils";

export function MarraLogo({
  tradeName = "ÓTICA MARRA",
  logoFileId,
  publicBrandUrl = false,
  size = "md",
  compact = false,
  className,
}: {
  tradeName?: string;
  logoFileId?: string | null;
  publicBrandUrl?: boolean;
  size?: "sm" | "md" | "lg";
  compact?: boolean;
  className?: string;
}) {
  const sizeBox =
    size === "lg"
      ? "h-14 w-14 rounded-2xl"
      : size === "sm"
        ? "h-8 w-8 rounded-lg"
        : "h-9 w-9 rounded-xl";

  const svgSize =
    size === "lg" ? "h-8 w-8" : size === "sm" ? "h-4 w-4" : "h-5 w-5";

  const src = logoFileId
    ? publicBrandUrl
      ? `/api/brand/logo?v=${logoFileId}`
      : `/api/files/${logoFileId}`
    : null;

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      {src ? (
        <img
          src={src}
          alt={tradeName}
          className={cn(
            sizeBox,
            "shrink-0 border border-marra-border object-contain p-0.5 bg-white"
          )}
        />
      ) : (
        <div
          className={cn(
            sizeBox,
            "flex shrink-0 items-center justify-center bg-marra-wine-soft border border-marra-wine-light/70 text-marra-wine-dark"
          )}
        >
          <svg
            viewBox="0 0 32 32"
            className={svgSize}
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <circle
              cx="10.5"
              cy="16.5"
              r="5.5"
              stroke="currentColor"
              strokeWidth="2.1"
            />
            <circle
              cx="21.5"
              cy="16.5"
              r="5.5"
              stroke="currentColor"
              strokeWidth="2.1"
            />
            <path
              d="M16 15.5C16.6 14.9 15.4 14.9 16 15.5Z"
              stroke="currentColor"
              strokeWidth="2"
            />
            <path
              d="M15.6 15.8C15.9 15.3 16.1 15.3 16.4 15.8"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M5 15.5L3.5 13.2"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M27 15.5L28.5 13.2"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </div>
      )}
      {!compact && (
        <div className="min-w-0 leading-tight">
          <p
            className={cn(
              "truncate font-bold tracking-wide text-marra-wine-dark",
              size === "lg" ? "text-base" : "text-sm"
            )}
          >
            {tradeName}
          </p>
        </div>
      )}
    </div>
  );
}
