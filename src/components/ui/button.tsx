"use client";

import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 rounded-md font-medium cursor-pointer",
    "transition-colors duration-150 select-none whitespace-nowrap",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
    "disabled:pointer-events-none disabled:opacity-50",
  ],
  {
    variants: {
      variant: {
        /** Primary action — Vivid Ops orange with deep ink text (WCAG AA) */
        primary: "bg-primary text-primary-foreground hover:bg-primary/90",
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        /** Teal action — secondary accent with white text (WCAG AA) */
        teal: "bg-accent-teal text-accent-teal-foreground hover:bg-accent-teal/90",
        /** Secondary / Outline — crisp 1px border */
        secondary: "border border-border bg-card text-foreground hover:bg-secondary",
        outline: "border border-border bg-card text-foreground hover:bg-secondary",
        /** Ghost — subtle hover */
        ghost: "text-foreground hover:bg-secondary",
        /** Destructive */
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        /** Yellow accent — deep ink text (WCAG AA) */
        gold: "bg-accent-yellow text-accent-yellow-foreground hover:bg-accent-yellow/90",
        /** Link style */
        link: "text-accent-teal underline-offset-4 hover:underline h-auto px-0 py-0",
      },
      size: {
        xs: "h-9 px-2.5 text-xs rounded-md min-w-[40px]",
        sm: "h-9 px-3 text-sm min-w-[40px]",
        md: "h-10 px-4 text-sm min-w-[44px]",
        lg: "h-11 px-5 text-base",
        xl: "h-12 px-6 text-base",
        icon: "h-10 w-10 p-0",
        "icon-sm": "h-9 w-9 p-0 rounded-md",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
}

export function Button({
  className,
  variant,
  size,
  loading,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading && (
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}

export { buttonVariants };
