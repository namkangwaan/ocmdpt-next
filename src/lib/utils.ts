import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge Tailwind classes safely — resolves conflicts, supports conditionals */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Consistent keyboard focus ring across all interactive elements */
export const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2 dark:focus-visible:ring-primary-400";

/** Disabled state utility */
export const disabledCls = "disabled:pointer-events-none disabled:opacity-50";
