"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { useAuthStore } from "@/stores/auth-store";
import { Card } from "@/components/Card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageAlert } from "@/components/PageAlert";
import { validateForceChangePassword } from "@/lib/validation/auth";

export default function ForceChangePasswordPage() {
  const router = useRouter();
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validated = validateForceChangePassword({
      oldPassword,
      newPassword,
      confirmPassword,
    });
    if (!validated.success) {
      setError(validated.firstError);
      return;
    }
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({
          oldPassword: validated.data.oldPassword,
          newPassword: validated.data.newPassword,
        }),
      });
      const data = await res.json();
      if (data.success) {
        const { user, setUser } = useAuthStore.getState();
        if (user) setUser({ ...user, mustChangePassword: false });
        router.push("/dashboard");
      } else {
        setError(data.message || "เกิดข้อผิดพลาด");
      }
    } catch {
      setError("เกิดข้อผิดพลาด");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-paper p-4">
      <Card className="w-full max-w-md p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-md bg-accent-yellow text-ink">
            <ShieldAlert size={22} aria-hidden />
          </div>
          <h1 className="text-xl font-bold text-ink">เปลี่ยนรหัสผ่าน</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            กรุณาตั้งรหัสผ่านใหม่ก่อนเข้าใช้งานระบบ
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <PageAlert tone="danger">{error}</PageAlert>}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="oldPassword">รหัสผ่านเดิม / รหัสผ่านชั่วคราว</Label>
            <Input
              id="oldPassword"
              type="password"
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="newPassword">รหัสผ่านใหม่</Label>
            <Input
              id="newPassword"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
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
              required
            />
          </div>
          <Button type="submit" loading={loading} className="w-full">
            {loading ? "กำลังบันทึก…" : "บันทึกรหัสผ่านใหม่"}
          </Button>
        </form>
      </Card>
    </main>
  );
}
