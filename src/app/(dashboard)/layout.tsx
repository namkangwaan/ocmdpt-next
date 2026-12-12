"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { SessionWarning } from "@/components/SessionWarning";
import { ChunkReloadGuard } from "@/components/ChunkReloadGuard";
import { useAuthStore } from "@/stores/auth-store";
import { useThemeStore } from "@/stores/theme-store";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { user, setUser } = useAuthStore();
  const { setTheme } = useThemeStore();

  useEffect(() => {
    setTheme("light");

    if (!user) {
      fetch("/api/auth/me")
        .then((res) => res.json())
        .then((data) => {
          if (data.success) {
            setUser(data.user);
          } else {
            router.push("/login");
          }
        })
        .catch(() => router.push("/login"));
    }
  }, [user, setUser, setTheme, router]);

  if (!user) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-ink border-t-transparent" />
          <p className="text-sm text-muted-foreground">กำลังโหลด…</p>
        </div>
      </div>
    );
  }

  return (
    <AppShell>
      {children}
      <SessionWarning />
      <ChunkReloadGuard />
    </AppShell>
  );
}
