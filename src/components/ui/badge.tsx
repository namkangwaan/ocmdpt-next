import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium leading-snug",
  {
    variants: {
      variant: {
        default: "border-border bg-secondary text-foreground",
        primary: "border-primary/40 bg-primary/20 text-ink",
        gold: "border-accent-yellow/60 bg-accent-yellow text-accent-yellow-foreground",
        success: "border-accent-teal bg-accent-teal text-accent-teal-foreground",
        warning: "border-amber-400 bg-amber-100 text-ink",
        danger: "border-destructive bg-destructive text-destructive-foreground",
        info: "border-accent-teal/40 bg-accent text-accent-teal",
        cyan: "border-accent-teal/40 bg-accent text-accent-teal",
        /** Thai status badges */
        received: "border-border bg-secondary text-foreground",
        auditing: "border-accent-teal/40 bg-accent text-accent-teal",
        finished: "border-accent-teal bg-accent-teal text-accent-teal-foreground",
        requesting: "border-accent-yellow bg-accent-yellow text-accent-yellow-foreground",
        proposed: "border-emerald-700 bg-emerald-700 text-white",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
}

export function Badge({ className, variant, dot, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      {dot && (
        <span
          className="h-1.5 w-1.5 rounded-full bg-current"
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}

export { badgeVariants };
