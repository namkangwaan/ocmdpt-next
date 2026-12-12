"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { Button } from "@/components/ui/button";

const IDLE_WARN_MS = 25 * 60 * 1000;
const IDLE_LOGOUT_MS = 30 * 60 * 1000;

export function SessionWarning() {
  const [warnVisible, setWarnVisible] = useState(false);

  useEffect(() => {
    let lastActivity = Date.now();
    const bump = () => {
      lastActivity = Date.now();
      if (warnVisible) setWarnVisible(false);
    };

    const events = ["mousedown", "keydown", "scroll", "touchstart"] as const;
    events.forEach((ev) => window.addEventListener(ev, bump, { passive: true }));

    const timer = window.setInterval(() => {
      const idle = Date.now() - lastActivity;
      if (idle >= IDLE_LOGOUT_MS) {
        window.location.href = "/login";
      } else if (idle >= IDLE_WARN_MS) {
        setWarnVisible(true);
      }
    }, 30_000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, bump));
      window.clearInterval(timer);
    };
  }, [warnVisible]);

  if (!warnVisible) return null;

  const handleExtend = async () => {
    await fetch("/api/auth/me").catch(() => null);
    setWarnVisible(false);
  };

  return (
    <div
      role="alert"
      className="fixed bottom-4 right-4 z-50 flex max-w-sm items-start gap-3 rounded-md border border-accent-yellow bg-card p-4 text-sm text-foreground shadow-md print:hidden"
    >
      <Clock size={18} className="mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
      <div className="flex flex-1 flex-col gap-2">
        <p className="font-semibold text-ink">เซสชันใกล้หมดอายุ</p>
        <p className="text-xs text-muted-foreground">
          ไม่มีการใช้งานต่อเนื่องเป็นเวลานาน ระบบจะออกจากระบบอัตโนมัติในอีกไม่กี่นาที
        </p>
        <div className="flex items-center gap-2">
          <Button type="button" size="sm" onClick={() => void handleExtend()}>
            ใช้งานต่อ
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => {
              window.location.href = "/login";
            }}
          >
            ออกจากระบบ
          </Button>
        </div>
      </div>
    </div>
  );
}
