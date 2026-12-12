import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type PageAlertProps = {
  children: ReactNode;
  tone?: "danger" | "success" | "info";
  className?: string;
};

export function PageAlert({ children, tone = "danger", className }: PageAlertProps) {
  return (
    <p
      role="alert"
      className={cn(
        "text-sm",
        tone === "danger" && "text-destructive",
        tone === "success" && "text-accent-teal",
        tone === "info" && "text-muted-foreground",
        className,
      )}
    >
      {children}
    </p>
  );
}
