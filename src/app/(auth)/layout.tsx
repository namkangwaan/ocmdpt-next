import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  // Pure wrapper layout to prevent component nesting issues
  return (
    <div className="min-h-screen">
      {children}
    </div>
  );
}
