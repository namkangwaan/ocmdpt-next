import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const nativeSelectClassName =
  "h-10 w-full rounded-md border border-input bg-card px-3 py-1 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

export function NativeSelect({ className, ...props }: ComponentProps<"select">) {
  return <select className={cn(nativeSelectClassName, className)} {...props} />;
}
