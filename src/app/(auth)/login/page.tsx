"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/auth-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageAlert } from "@/components/PageAlert";
import { validateLogin } from "@/lib/validation/auth";

export default function LoginPage() {
  const router = useRouter();
  const setUser = useAuthStore((s) => s.setUser);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validated = validateLogin({ username, password });
    if (!validated.success) {
      setError(validated.firstError);
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify(validated.data),
      });
      const data = await res.json();
      if (data.success) {
        setUser(data.user);
        router.push(data.user.mustChangePassword ? "/force-change-password" : "/dashboard");
      } else {
        setError(data.message || "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง");
      }
    } catch {
      setError("ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="grid min-h-screen w-full grid-cols-1 bg-paper md:grid-cols-[minmax(480px,1fr)_500px] lg:grid-cols-[minmax(600px,1fr)_560px]">
      {/* Left Brand Panel */}
      <div className="relative hidden flex-col justify-between border-r border-border bg-paper p-12 md:flex lg:p-20">
        <div className="relative z-10 pr-4">
          <div className="mb-12 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-primary text-sm font-bold text-white">
            ก.ค.ศ.
          </div>

          <h1 className="mb-5 text-4xl font-bold leading-[1.15] tracking-tight text-ink lg:text-5xl">
            ระบบกำกับ ติดตาม
            <br />
            และตรวจสอบคำสั่ง
          </h1>
          <p className="max-w-md text-base leading-relaxed text-muted-foreground lg:text-lg">
            แพลตฟอร์มบริหารจัดการคำสั่งและตรวจสอบสถานะการดำเนินงาน (oCMD Platform) ของสำนักงาน ก.ค.ศ.
          </p>
        </div>

        <div className="relative z-10 mt-auto">
          <div className="mb-5 h-[2px] w-12 bg-gold-500" />
          <p className="text-sm font-medium text-muted-foreground">
            สำนักงานคณะกรรมการข้าราชการครูและบุคลากรทางการศึกษา
          </p>
        </div>

        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
          <div
            className="absolute inset-0 opacity-[0.03]"
            style={{
              backgroundImage:
                "linear-gradient(#1b3d7a 1px, transparent 1px), linear-gradient(90deg, #1b3d7a 1px, transparent 1px)",
              backgroundSize: "64px 64px",
            }}
          />
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="flex flex-col justify-center bg-card px-8 py-12 md:px-14 lg:px-16">
        <div className="mx-auto w-full max-w-[400px]">
          <div className="mb-8 md:hidden">
            <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-xs font-bold text-white">
              ก.ค.ศ.
            </div>
            <h1 className="text-2xl font-bold text-ink">oCMD Platform</h1>
          </div>

          <div className="mb-8">
            <h2 className="text-2xl font-bold text-ink">เข้าสู่ระบบ</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              ลงชื่อเข้าใช้ด้วยบัญชีผู้ใช้ระบบของท่าน
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="username">ชื่อผู้ใช้หรืออีเมล</Label>
              <Input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                required
                placeholder="กรอกชื่อผู้ใช้"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={loading}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">รหัสผ่าน</Label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-accent-teal hover:underline"
                >
                  ลืมรหัสผ่าน?
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  placeholder="กรอกรหัสผ่าน"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                  className="pr-16"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? "ซ่อน" : "แสดง"}
                </button>
              </div>
            </div>

            {error && <PageAlert tone="danger">{error}</PageAlert>}

            <Button type="submit" loading={loading} className="mt-2 h-11 w-full text-base font-semibold">
              {loading ? "กำลังเข้าสู่ระบบ…" : "เข้าสู่ระบบ"}
            </Button>
          </form>

          <p className="mt-10 border-t border-border pt-6 text-center text-xs text-muted-foreground">
            สงวนลิขสิทธิ์ © {new Date().getFullYear()} สำนักงาน ก.ค.ศ.
          </p>
        </div>
      </div>
    </main>
  );
}
