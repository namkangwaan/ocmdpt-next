"use client";

import { AgencyCombobox, type AgencyOption } from "@/components/AgencyCombobox";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  validateProfileChangePassword,
  validateProfileUpdate,
} from "@/lib/validation/auth";
import { useAuthStore } from "@/stores/auth-store";
import { getUserRoles } from "@/lib/constants/roles";
import {
  BadgeCheck,
  Building2,
  Loader2,
  Lock,
  Mail,
  Phone,
  Save,
  User,
} from "lucide-react";
import { useEffect, useState } from "react";

const ROLE_LABELS: Record<string, string> = {
  ADMIN: "ผู้ดูแลระบบ",
  DIRECTOR: "ผู้อำนวยการ",
  HEAD: "หัวหน้ากลุ่ม",
  STAFF: "เจ้าหน้าที่",
  CLERK: "น้องธุรการ",
  AGENCY: "เจ้าหน้าที่หน่วยงาน",
};

const ROLE_COLORS: Record<string, string> = {
  ADMIN: "bg-rose-50 text-rose-600",
  DIRECTOR: "bg-purple-50 text-purple-600",
  HEAD: "bg-indigo-50 text-indigo-600",
  STAFF: "bg-emerald-50 text-emerald-600",
  CLERK: "bg-amber-50 text-amber-600",
  AGENCY: "bg-primary-50 text-primary-700",
};

export default function ProfilePage() {
  const { user, updateUser } = useAuthStore();
  const { success, error } = useToast();

  const [profileForm, setProfileForm] = useState({
    fullname: user?.fullname ?? "",
    email: user?.email ?? "",
    phone: user?.phone ?? "",
    agencyId: user?.agencyId ?? "",
  });
  const [agencyOptions, setAgencyOptions] = useState<AgencyOption[]>([]);

  useEffect(() => {
    if (user) {
      setProfileForm({
        fullname: user.fullname ?? "",
        email: user.email ?? "",
        phone: user.phone ?? "",
        agencyId: user.agencyId ?? "",
      });
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    fetch("/api/config/agencies?scope=profile", { credentials: "include" })
      .then((res) => res.json())
      .then((data) => {
        if (active && data.success && Array.isArray(data.data)) {
          const mapped: AgencyOption[] = data.data.map(
            (a: { id: string; shortName?: string; unitName: string }) => ({
              id: a.id,
              name: a.shortName ? `${a.shortName} — ${a.unitName}` : a.unitName,
            }),
          );
          setAgencyOptions(mapped);
        }
      })
      .catch(() => {
        // Non-fatal: keep agency options empty on network error
      });
    return () => {
      active = false;
    };
  }, []);

  const [pwForm, setPwForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const validated = validateProfileUpdate(profileForm);
    if (!validated.success) {
      error("ข้อมูลไม่ถูกต้อง", validated.firstError);
      return;
    }
    setSavingProfile(true);
    try {
      const payload =
        user?.affiliationSource === "EDUID"
          ? {
            fullname: validated.data.fullname,
            email: validated.data.email,
            phone: validated.data.phone,
          }
          : validated.data;
      const res = await fetch("/api/auth/profile", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        success("อัพเดทข้อมูลสำเร็จ");
        updateUser({
          fullname: data.user.fullname,
          email: data.user.email,
          phone: data.user.phone,
          agencyId: data.user.agencyId ?? null,
          agency: data.user.agency ?? null,
          affiliationSource: data.user.affiliationSource,
        });
      } else {
        error("อัพเดทไม่สำเร็จ", data.message);
      }
    } catch {
      error("เกิดข้อผิดพลาด");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const validated = validateProfileChangePassword(pwForm);
    if (!validated.success) {
      error("รหัสผ่านไม่ถูกต้อง", validated.firstError);
      return;
    }
    setSavingPw(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({
          currentPassword: validated.data.currentPassword,
          newPassword: validated.data.newPassword,
        }),
      });
      const data = await res.json();
      if (data.success) {
        success("เปลี่ยนรหัสผ่านสำเร็จ");
        setPwForm({
          currentPassword: "",
          newPassword: "",
          confirmPassword: "",
        });
      } else {
        error("เปลี่ยนรหัสผ่านไม่สำเร็จ", data.message);
      }
    } catch {
      error("เกิดข้อผิดพลาด");
    } finally {
      setSavingPw(false);
    }
  };

  if (!user) return null;

  return (
    <div className="animate-in space-y-8 pb-20 max-w-3xl">
      {/* Header */}
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center text-white shadow-sm">
          <User className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold font-display text-slate-900">
            โปรไฟล์ของฉัน
          </h1>
          <p className="text-slate-500 text-xs font-medium mt-0.5">
            My Profile
          </p>
        </div>
      </div>

      {/* Identity Card */}
      <div className="bg-white rounded-xl p-8 border border-slate-100 shadow-sm">
        <div className="flex items-center gap-6 pb-6 border-b border-slate-50">
          <div className="w-20 h-20 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
            <span className="text-3xl font-bold">
              {user.fullname.charAt(0)}
            </span>
          </div>
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              {user.fullname}
            </h2>
            <p className="text-slate-400 font-semibold text-sm">@{user.username}</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {getUserRoles(user).map((r) => (
                <span
                  key={r}
                  className={cn(
                    "inline-flex items-center text-xs font-medium px-3 py-1 rounded-full",
                    ROLE_COLORS[r] ?? "bg-slate-100 text-slate-700",
                  )}
                >
                  <BadgeCheck className="inline w-3 h-3 mr-1" aria-hidden="true" />
                  {ROLE_LABELS[r] ?? r}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 pt-6">
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-400">
              Username
            </p>
            <p className="font-semibold text-slate-700 font-mono">
              {user.username}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-400">
              อีเมล
            </p>
            <p className="font-semibold text-slate-700 flex items-center gap-2">
              <Mail className="w-3.5 h-3.5 text-slate-300" />
              {user.email || "—"}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-400">
              เบอร์โทร
            </p>
            <p className="font-semibold text-slate-700 flex items-center gap-2">
              <Phone className="w-3.5 h-3.5 text-slate-300" />
              {user.phone || "—"}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-400">
              สังกัดหน่วยงาน
            </p>
            <p className="font-semibold text-slate-700 flex items-center gap-2">
              <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>{user.agency?.shortName || user.agency?.unitName || "สำนักงาน ก.ค.ศ."}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Edit Profile Form */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white rounded-xl p-8 border border-slate-100 shadow-sm space-y-6"
      >
        <h3 className="text-base font-semibold text-slate-900 pb-4 border-b border-slate-50">
          แก้ไขข้อมูลส่วนตัว
        </h3>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="field-label">ชื่อ-นามสกุล</label>
            <input
              value={profileForm.fullname}
              onChange={(e) =>
                setProfileForm((p) => ({ ...p, fullname: e.target.value }))
              }
              className="shadcn-input"
              placeholder="ชื่อ-นามสกุล"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="field-label">อีเมล</label>
              <input
                type="email"
                value={profileForm.email}
                onChange={(e) =>
                  setProfileForm((p) => ({ ...p, email: e.target.value }))
                }
                className="shadcn-input"
                placeholder="email@example.com"
              />
            </div>
            <div className="space-y-1.5">
              <label className="field-label">เบอร์โทรศัพท์</label>
              <input
                type="tel"
                value={profileForm.phone}
                onChange={(e) =>
                  setProfileForm((p) => ({ ...p, phone: e.target.value }))
                }
                className="shadcn-input"
                placeholder="0XX-XXX-XXXX"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="profile-agency" className="field-label mb-0">
                สังกัดหน่วยงาน
              </label>
              <span className="text-xs font-medium text-primary">
                {user.affiliationSource === "EDUID"
                  ? "ล็อกตามข้อมูล Edu ID"
                  : "เลือกได้ระหว่างพัฒนา"}
              </span>
            </div>
            <AgencyCombobox
              key={`${profileForm.agencyId}-${agencyOptions.length}`}
              id="profile-agency"
              options={agencyOptions}
              value={profileForm.agencyId}
              disabled={user.affiliationSource === "EDUID"}
              placeholder="พิมพ์ชื่อย่อหรือชื่อหน่วยงาน (เช่น สำนักงาน ก.ค.ศ., สพป., สพม.)"
              onChange={(id) =>
                setProfileForm((p) => ({ ...p, agencyId: id }))
              }
            />
            <p className="text-xs text-slate-500">
              {user.affiliationSource === "EDUID"
                ? "ข้อมูลสังกัดเชื่อมต่อจากระบบ Edu ID แล้ว ไม่สามารถแก้ไขผ่านระบบนี้ได้"
                : "ธีมสีของระบบจะปรับอัตโนมัติตามสังกัด (สำนักงาน ก.ค.ศ. ใช้ธีมฟ้าน้ำเงินสว่าง / หน่วยงานอื่นใช้ธีมน้ำเงินราชการนุ่มนวล)"}
            </p>
          </div>
        </div>
        <button
          type="submit"
          disabled={savingProfile}
          className="flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-lg font-semibold text-sm shadow-sm hover:bg-primary-dark transition-colors disabled:opacity-50"
        >
          {savingProfile ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          บันทึกข้อมูล
        </button>
      </form>

      {/* Change Password Form */}
      <form
        onSubmit={handleChangePassword}
        className="bg-white rounded-xl p-8 border border-slate-100 shadow-sm space-y-6"
      >
        <h3 className="text-base font-semibold text-slate-900 pb-4 border-b border-slate-50 flex items-center gap-2">
          <Lock className="w-4 h-4 text-slate-400" />
          เปลี่ยนรหัสผ่าน
        </h3>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="field-label">รหัสผ่านปัจจุบัน</label>
            <input
              type="password"
              required
              value={pwForm.currentPassword}
              onChange={(e) =>
                setPwForm((p) => ({ ...p, currentPassword: e.target.value }))
              }
              className="shadcn-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="field-label">รหัสผ่านใหม่</label>
              <input
                type="password"
                required
                value={pwForm.newPassword}
                onChange={(e) =>
                  setPwForm((p) => ({ ...p, newPassword: e.target.value }))
                }
                className="shadcn-input"
              />
            </div>
            <div className="space-y-1.5">
              <label className="field-label">ยืนยันรหัสผ่านใหม่</label>
              <input
                type="password"
                required
                value={pwForm.confirmPassword}
                onChange={(e) =>
                  setPwForm((p) => ({ ...p, confirmPassword: e.target.value }))
                }
                className={cn(
                  "shadcn-input",
                  pwForm.confirmPassword &&
                    pwForm.confirmPassword !== pwForm.newPassword
                    ? "border-rose-300 focus:ring-rose-300"
                    : "",
                )}
              />
              {pwForm.confirmPassword &&
                pwForm.confirmPassword !== pwForm.newPassword && (
                  <p className="text-xs font-medium text-rose-500">
                    รหัสผ่านไม่ตรงกัน
                  </p>
                )}
            </div>
          </div>
        </div>
        <button
          type="submit"
          disabled={
            savingPw ||
            (!!pwForm.confirmPassword &&
              pwForm.confirmPassword !== pwForm.newPassword)
          }
          className="flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-lg font-semibold text-sm hover:bg-primary-700 transition-colors disabled:opacity-50"
        >
          {savingPw ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Lock className="w-4 h-4" />
          )}
          เปลี่ยนรหัสผ่าน
        </button>
      </form>
    </div>
  );
}
