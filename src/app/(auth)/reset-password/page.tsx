"use client";

import { useEffect, useRef, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { KeyRound } from "lucide-react";
import { Card } from "@/components/Card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageAlert } from "@/components/PageAlert";
import { validateResetPassword } from "@/lib/validation/auth";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  if (!token) {
    return (
      <div className="space-y-4 text-center">
        <PageAlert tone="danger">ลิงก์ไม่ถูกต้องหรือหมดอายุ</PageAlert>
        <Link href="/login" className="text-sm font-medium text-accent-teal hover:underline">
          กลับไปหน้าเข้าสู่ระบบ
        </Link>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validated = validateResetPassword({
      token: token ?? "",
      password,
      confirmPassword,
    });
    if (!validated.success) {
      setError(validated.firstError);
      return;
    }
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({
          token: validated.data.token,
          newPassword: validated.data.password,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setSuccess(true);
        redirectTimerRef.current = setTimeout(() => router.push("/login"), 2000);
      } else {
        setError(data.message || "เกิดข้อผิดพลาด");
      }
    } catch {
      setError("เกิดข้อผิดพลาด");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="rounded-md border border-accent-teal/40 bg-accent p-4 text-center text-sm text-accent-teal">
        รีเซ็ตรหัสผ่านเรียบร้อยแล้ว กำลังไปหน้าเข้าสู่ระบบ…
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <PageAlert tone="danger">{error}</PageAlert>}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">รหัสผ่านใหม่</Label>
        <Input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="อย่างน้อย 6 ตัวอักษร"
          required
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="confirmPassword">ยืนยันรหัสผ่านใหม่</Label>
        <Input
          id="confirmPassword"
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="กรอกรหัสผ่านอีกครั้ง"
          required
        />
      </div>
      <p className="text-xs text-muted-foreground">
        ต้องมี: ตัวพิมพ์ใหญ่, ตัวพิมพ์เล็ก, ตัวเลข, สัญลักษณ์
      </p>
      <Button type="submit" loading={loading} className="w-full">
        {loading ? "กำลังรีเซ็ต…" : "ตั้งรหัสผ่านใหม่"}
      </Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-paper p-4">
      <Card className="w-full max-w-md p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-md bg-primary text-white">
            <KeyRound size={22} aria-hidden />
          </div>
          <h1 className="text-xl font-bold text-ink">ตั้งรหัสผ่านใหม่</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            กำหนดรหัสผ่านใหม่สำหรับบัญชีของคุณ
          </p>
        </div>
        <Suspense fallback={<p className="text-center text-sm text-muted-foreground">กำลังโหลด…</p>}>
          <ResetPasswordForm />
        </Suspense>
      </Card>
    </main>
  );
}
