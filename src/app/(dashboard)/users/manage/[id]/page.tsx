"use client";

import { AgencyCombobox, type AgencyOption } from "@/components/AgencyCombobox";
import { NativeSelect } from "@/components/NativeSelect";
import { useToast } from "@/hooks/use-toast";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { cn } from "@/lib/utils";
import {
  validateAdminSetPassword,
  validateUsernameUpdate,
} from "@/lib/validation/auth";
import type { Role } from "@/types/enums";
import {
  Briefcase,
  Check,
  ChevronLeft,
  Copy,
  Edit2,
  Fingerprint,
  IdCard,
  KeyRound,
  Loader2,
  LockOpen,
  Mail,
  Save,
  Shield,
  User as UserIcon,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

interface UserDetail {
  id: string;
  username: string;
  fullname: string;
  titleTh: string;
  firstNameTh: string;
  middleNameTh: string;
  lastNameTh: string;
  titleEn: string;
  firstNameEn: string;
  middleNameEn: string;
  lastNameEn: string;
  nickname: string;
  gender: string;
  employeeCode: string;
  positionTitle: string;
  personnelType: string;
  positionLevel: string;
  role: Role;
  extraRoles?: Role[];
  groupId: string | null;
  group?: { id: string; groupName: string } | null;
  agencyId: string | null;
  agency?: { id: string; shortName: string; unitName: string } | null;
  email: string;
  phone: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  twoFactorEnabled: boolean;
  passkeyEnabled: boolean;
}

interface GroupItem {
  id: string;
  groupName: string;
}

type DetailTab = "overview" | "personal" | "permissions" | "hierarchy" | "account";

const TABS: { key: DetailTab; label: string }[] = [
  { key: "overview", label: "จัดการข้อมูลผู้ใช้งาน" },
  { key: "personal", label: "จัดการข้อมูลส่วนบุคคล" },
  { key: "permissions", label: "จัดการสิทธิ์" },
  { key: "hierarchy", label: "จัดการสายบังคับบัญชา" },
  { key: "account", label: "จัดการบัญชี" },
];

const ROLE_DESCRIPTIONS: Record<Role, string> = {
  ADMIN: "ผู้ดูแลระบบสูงสุด จัดการผู้ใช้งาน สิทธิ์ ข้อมูลพื้นฐาน และการตั้งค่าระบบทั้งหมด",
  DIRECTOR: "ผู้บริหารระดับสูง ดูรายงานสรุปภาพรวมและติดตามสถานะคำสั่งทุกกลุ่มงาน",
  HEAD: "หัวหน้ากลุ่มงาน มอบหมายงานให้เจ้าหน้าที่และกำกับติดตามคำสั่งในกลุ่มงานของตน",
  CLERK: "เจ้าหน้าที่ธุรการ ลงทะเบียนรับหนังสือและบันทึกคำสั่งเข้าสู่ระบบ",
  STAFF: "เจ้าหน้าที่ผู้ตรวจสอบ ตรวจสอบคำสั่งและปรับปรุงสถานะการดำเนินงาน",
  AGENCY: "เจ้าหน้าที่หน่วยงานภายนอก (สพป./สพม./ส่วนราชการ) ส่งคำสั่งและติดตามสถานะของหน่วยงานตนเอง",
};

function splitDisplayFullname(fullname: string): { first: string; last: string } {
  const parts = fullname.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first: "", last: "" };
  if (parts.length === 1) return { first: parts[0], last: "" };
  return { first: parts.slice(0, -1).join(" "), last: parts[parts.length - 1] };
}

export default function UserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { success, error } = useToast();

  const [activeTab, setActiveTab] = useState<DetailTab>("overview");
  const [userDetail, setUserDetail] = useState<UserDetail | null>(null);
  const [groups, setGroups] = useState<GroupItem[]>([]);
  const [agencyOptions, setAgencyOptions] = useState<AgencyOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Edit profile/overview modal
  const [editingInfo, setEditingInfo] = useState(false);
  const [infoForm, setInfoForm] = useState({
    fullname: "",
    titleTh: "",
    firstNameTh: "",
    middleNameTh: "",
    lastNameTh: "",
    titleEn: "",
    firstNameEn: "",
    middleNameEn: "",
    lastNameEn: "",
    nickname: "",
    gender: "",
    email: "",
    phone: "",
    employeeCode: "",
    positionTitle: "",
    personnelType: "",
    positionLevel: "",
    agencyId: "",
  });

  // Role & Group forms
  const [roleValue, setRoleValue] = useState<Role>("STAFF");
  const [extraRolesValue, setExtraRolesValue] = useState<Role[]>([]);
  const [groupValue, setGroupValue] = useState<string>("");

  // Account modals
  const [editUsernameOpen, setEditUsernameOpen] = useState(false);
  const [usernameDraft, setUsernameDraft] = useState("");
  const [editPasswordOpen, setEditPasswordOpen] = useState(false);
  const [passwordDraft, setPasswordDraft] = useState("");
  const [confirmPasswordDraft, setConfirmPasswordDraft] = useState("");
  const [resetLinkModal, setResetLinkModal] = useState<{ email: string; resetLink?: string } | null>(null);
  const [sendingResetLink, setSendingResetLink] = useState(false);
  const [disabling2FA, setDisabling2FA] = useState(false);

  const syncFormFromUser = useCallback((u: UserDetail) => {
    const fallback = splitDisplayFullname(u.fullname || "");
    setInfoForm({
      fullname: u.fullname || "",
      titleTh: u.titleTh || "",
      firstNameTh: u.firstNameTh || fallback.first,
      middleNameTh: u.middleNameTh || "",
      lastNameTh: u.lastNameTh || fallback.last,
      titleEn: u.titleEn || "",
      firstNameEn: u.firstNameEn || "",
      middleNameEn: u.middleNameEn || "",
      lastNameEn: u.lastNameEn || "",
      nickname: u.nickname || "",
      gender: u.gender || "",
      email: u.email || "",
      phone: u.phone || "",
      employeeCode: u.employeeCode || u.username || "",
      positionTitle: u.positionTitle || "",
      personnelType: u.personnelType || "",
      positionLevel: u.positionLevel || "",
      agencyId: u.agencyId || "",
    });
    setRoleValue(u.role);
    setExtraRolesValue((u.extraRoles ?? []).filter((r) => r !== u.role));
    setGroupValue(u.groupId || "");
    setUsernameDraft(u.username);
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, gRes, aRes] = await Promise.all([
        fetch(`/api/users/${id}`, { credentials: "include" }),
        fetch("/api/config/groups", { credentials: "include" }),
        fetch("/api/config/agencies?scope=profile", { credentials: "include" }),
      ]);
      const [uData, gData, aData] = await Promise.all([uRes.json(), gRes.json(), aRes.json()]);
      if (uData.success && uData.data) {
        setUserDetail(uData.data as UserDetail);
        syncFormFromUser(uData.data as UserDetail);
      } else {
        error("ไม่พบข้อมูลผู้ใช้งาน", uData.message);
      }
      if (gData.success && Array.isArray(gData.data)) setGroups(gData.data);
      if (aData.success && Array.isArray(aData.data)) {
        setAgencyOptions(
          aData.data.map((a: { id: string; shortName?: string; unitName: string }) => ({
            id: a.id,
            name: a.shortName ? `${a.shortName} — ${a.unitName}` : a.unitName,
          })),
        );
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถโหลดข้อมูลผู้ใช้งานได้");
    } finally {
      setLoading(false);
    }
  }, [id, error, syncFormFromUser]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const patchUser = async (payload: Record<string, unknown>, okMessage: string) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/users/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success && data.data) {
        setUserDetail(data.data as UserDetail);
        syncFormFromUser(data.data as UserDetail);
        success(okMessage);
        return true;
      }
      error("บันทึกไม่สำเร็จ", data.message);
      return false;
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถติดต่อเซิร์ฟเวอร์ได้");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    const composedTh = [infoForm.titleTh, infoForm.firstNameTh, infoForm.middleNameTh, infoForm.lastNameTh]
      .map((s) => s.trim())
      .filter(Boolean)
      .join(" ");
    const ok = await patchUser(
      {
        ...infoForm,
        fullname: composedTh || infoForm.fullname,
      },
      "บันทึกข้อมูลผู้ใช้งานเรียบร้อยแล้ว",
    );
    if (ok) setEditingInfo(false);
  };

  const handleDisable2FA = async () => {
    if (!userDetail) return;
    setDisabling2FA(true);
    try {
      const res = await fetch(`/api/users/${id}/disable-2fa`, {
        method: "POST",
        headers: { "X-Requested-With": "XMLHttpRequest" },
      });
      const data = await res.json();
      if (data.success) {
        success("ปลด 2FA เรียบร้อยแล้ว");
        setUserDetail((prev) => (prev ? { ...prev, twoFactorEnabled: false } : prev));
      } else {
        error("ปลด 2FA ไม่สำเร็จ", data.message);
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถติดต่อเซิร์ฟเวอร์ได้");
    } finally {
      setDisabling2FA(false);
    }
  };

  const handleSendResetLink = async () => {
    if (!userDetail) return;
    setSendingResetLink(true);
    try {
      const res = await fetch(`/api/users/${id}/send-reset-link`, {
        method: "POST",
        headers: { "X-Requested-With": "XMLHttpRequest" },
      });
      const data = await res.json();
      if (data.success) {
        success("สร้างลิงก์รีเซ็ตรหัสผ่านแล้ว", data.message);
        setResetLinkModal({ email: data.email, resetLink: data.resetLink });
        setUserDetail((prev) => (prev ? { ...prev, mustChangePassword: true } : prev));
      } else {
        error("ส่งลิงก์ไม่สำเร็จ", data.message);
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถติดต่อเซิร์ฟเวอร์ได้");
    } finally {
      setSendingResetLink(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" aria-hidden="true" />
      </div>
    );
  }

  if (!userDetail) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-4">
        <p className="text-slate-600 font-semibold">ไม่พบข้อมูลผู้ใช้งานที่ต้องการ</p>
        <Link
          href="/users/manage"
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-xl text-sm font-semibold"
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          กลับหน้ารายชื่อผู้ใช้งาน
        </Link>
      </div>
    );
  }

  const thFallback = splitDisplayFullname(userDetail.fullname || "");
  const displayFirstTh = userDetail.firstNameTh || thFallback.first || "—";
  const displayLastTh = userDetail.lastNameTh || thFallback.last || "—";

  return (
    <div className="space-y-6 pb-20 max-w-6xl mx-auto">
      {/* Top Identity & Tabs Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              aria-label="กลับหน้ารายชื่อผู้ใช้งาน"
              onClick={() => router.push("/users/manage")}
              className="w-10 h-10 rounded-full bg-slate-100 hover:bg-primary-50 text-slate-600 hover:text-primary flex items-center justify-center transition-colors shrink-0"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>

            <div className="w-12 h-12 rounded-full bg-primary-50 border border-primary-200 flex items-center justify-center text-primary font-bold text-lg shrink-0">
              {userDetail.fullname?.charAt(0) || "U"}
            </div>

            <div className="min-w-0">
              <p className="text-xs font-bold text-primary">รายละเอียดข้อมูลผู้ใช้งาน</p>
              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold">
                  {ROLE_LABELS[userDetail.role] ?? userDetail.role}
                </span>
                {(userDetail.extraRoles ?? [])
                  .filter((r) => r !== userDetail.role)
                  .map((r) => (
                    <span
                      key={r}
                      className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold"
                    >
                      +{ROLE_LABELS[r] ?? r}
                    </span>
                  ))}
                <h1 className="text-lg font-bold text-slate-900 truncate">{userDetail.fullname}</h1>
              </div>
              <p className="text-xs text-slate-500 truncate mt-0.5">{userDetail.email || "ยังไม่ได้ระบุอีเมล"}</p>
            </div>
          </div>

          <div className="text-right text-xs text-slate-500">
            <p className="font-mono font-semibold text-slate-700">@{userDetail.username}</p>
            <p className="mt-0.5">{userDetail.agency?.shortName || userDetail.agency?.unitName || "สำนักงาน ก.ค.ศ."}</p>
          </div>
        </div>

        {/* Tabs (ซ่อนแท็บกลุ่มงาน/สายบังคับบัญชาสำหรับผู้ใช้หน่วยงานภายนอก AGENCY) */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          {TABS.filter((tab) => !(userDetail.role === "AGENCY" && tab.key === "hierarchy")).map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  "px-4 py-2 rounded-full text-sm font-semibold transition-colors border",
                  active
                    ? "bg-primary-50 text-primary border-primary hover:bg-primary-100"
                    : "bg-white text-slate-600 border-transparent hover:bg-slate-50 hover:text-primary",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab 1: จัดการข้อมูลผู้ใช้งาน (Inline view & inline edit) */}
      {activeTab === "overview" && (
        <form onSubmit={handleSaveInfo} className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm px-6 py-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary-50 text-primary flex items-center justify-center">
                <UserIcon className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">ข้อมูลผู้ใช้งาน</h2>
                {editingInfo && (
                  <p className="text-xs text-primary font-medium">กำลังแก้ไขข้อมูลแบบ Inline</p>
                )}
              </div>
            </div>
            {!editingInfo ? (
              <button
                type="button"
                onClick={() => setEditingInfo(true)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-xl text-sm font-semibold hover:bg-primary-700 transition-colors"
              >
                <Edit2 className="w-4 h-4" aria-hidden="true" />
                แก้ไขข้อมูล
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    syncFormFromUser(userDetail);
                    setEditingInfo(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-300 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-50 transition-colors"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-xl text-sm font-semibold hover:bg-primary-700 transition-colors disabled:opacity-50"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Save className="w-4 h-4" aria-hidden="true" />}
                  {saving ? "กำลังบันทึก..." : "บันทึกข้อมูล"}
                </button>
              </div>
            )}
          </div>

          {/* ชื่อ-นามสกุล (TH / EN) */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-slate-900 font-bold text-sm">
              <div className="w-8 h-8 rounded-lg bg-primary-50 text-primary flex items-center justify-center">
                <IdCard className="w-4 h-4" aria-hidden="true" />
              </div>
              <span>ชื่อ-นามสกุล</span>
            </div>
            {!editingInfo ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs text-slate-500">
                      <th className="py-2.5 pr-4 w-16">ภาษา</th>
                      <th className="py-2.5 pr-4">คำนำหน้าชื่อ</th>
                      <th className="py-2.5 pr-4">ชื่อ</th>
                      <th className="py-2.5 pr-4">ชื่อกลาง</th>
                      <th className="py-2.5">นามสกุล</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-3 pr-4">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-bold">TH</span>
                      </td>
                      <td className="py-3 pr-4 text-slate-800">{userDetail.titleTh || "ไม่ระบุ"}</td>
                      <td className="py-3 pr-4 font-semibold text-slate-900">{displayFirstTh}</td>
                      <td className="py-3 pr-4 text-slate-500">{userDetail.middleNameTh || "ไม่ระบุ"}</td>
                      <td className="py-3 font-semibold text-slate-900">{displayLastTh}</td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-bold">EN</span>
                      </td>
                      <td className="py-3 pr-4 text-slate-800">{userDetail.titleEn || "ไม่ระบุ"}</td>
                      <td className="py-3 pr-4 text-slate-800">{userDetail.firstNameEn || "ไม่ระบุ"}</td>
                      <td className="py-3 pr-4 text-slate-500">{userDetail.middleNameEn || "ไม่ระบุ"}</td>
                      <td className="py-3 text-slate-800">{userDetail.lastNameEn || "ไม่ระบุ"}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="field-label">คำนำหน้า (TH)</label>
                    <input value={infoForm.titleTh} onChange={(e) => setInfoForm((p) => ({ ...p, titleTh: e.target.value }))} className="shadcn-input" placeholder="นาย/นางสาว" />
                  </div>
                  <div>
                    <label className="field-label">ชื่อ (TH)</label>
                    <input value={infoForm.firstNameTh} onChange={(e) => setInfoForm((p) => ({ ...p, firstNameTh: e.target.value }))} className="shadcn-input" />
                  </div>
                  <div>
                    <label className="field-label">ชื่อกลาง (TH)</label>
                    <input value={infoForm.middleNameTh} onChange={(e) => setInfoForm((p) => ({ ...p, middleNameTh: e.target.value }))} className="shadcn-input" />
                  </div>
                  <div>
                    <label className="field-label">นามสกุล (TH)</label>
                    <input value={infoForm.lastNameTh} onChange={(e) => setInfoForm((p) => ({ ...p, lastNameTh: e.target.value }))} className="shadcn-input" />
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="field-label">Title (EN)</label>
                    <input value={infoForm.titleEn} onChange={(e) => setInfoForm((p) => ({ ...p, titleEn: e.target.value }))} className="shadcn-input" placeholder="Mr./Ms." />
                  </div>
                  <div>
                    <label className="field-label">First Name</label>
                    <input value={infoForm.firstNameEn} onChange={(e) => setInfoForm((p) => ({ ...p, firstNameEn: e.target.value }))} className="shadcn-input" />
                  </div>
                  <div>
                    <label className="field-label">Middle Name</label>
                    <input value={infoForm.middleNameEn} onChange={(e) => setInfoForm((p) => ({ ...p, middleNameEn: e.target.value }))} className="shadcn-input" />
                  </div>
                  <div>
                    <label className="field-label">Last Name</label>
                    <input value={infoForm.lastNameEn} onChange={(e) => setInfoForm((p) => ({ ...p, lastNameEn: e.target.value }))} className="shadcn-input" />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 2-Column General + Employee Info */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
              <div className="flex items-center gap-2.5 text-slate-900 font-bold text-sm">
                <div className="w-8 h-8 rounded-lg bg-primary-50 text-primary flex items-center justify-center">
                  <UserIcon className="w-4 h-4" aria-hidden="true" />
                </div>
                <span>ข้อมูลทั่วไป</span>
              </div>
              {!editingInfo ? (
                <dl className="divide-y divide-slate-100 text-sm">
                  <div className="py-3 grid grid-cols-3 gap-2">
                    <dt className="text-slate-500">ชื่อเล่น</dt>
                    <dd className="col-span-2 text-slate-800 font-medium">{userDetail.nickname || "ไม่ระบุ"}</dd>
                  </div>
                  <div className="py-3 grid grid-cols-3 gap-2">
                    <dt className="text-slate-500">E-mail</dt>
                    <dd className="col-span-2 text-slate-900 font-medium">{userDetail.email || "ไม่ระบุ"}</dd>
                  </div>
                  <div className="py-3 grid grid-cols-3 gap-2">
                    <dt className="text-slate-500">เพศ</dt>
                    <dd className="col-span-2 text-slate-800 font-medium">{userDetail.gender || "ไม่ระบุ"}</dd>
                  </div>
                  <div className="py-3 grid grid-cols-3 gap-2">
                    <dt className="text-slate-500">เบอร์โทรศัพท์</dt>
                    <dd className="col-span-2 text-slate-800 font-medium">{userDetail.phone || "ไม่ระบุ"}</dd>
                  </div>
                </dl>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="field-label">ชื่อเล่น</label>
                    <input value={infoForm.nickname} onChange={(e) => setInfoForm((p) => ({ ...p, nickname: e.target.value }))} className="shadcn-input" />
                  </div>
                  <div>
                    <label className="field-label">เพศ</label>
                    <NativeSelect value={infoForm.gender} onChange={(e) => setInfoForm((p) => ({ ...p, gender: e.target.value }))}>
                      <option value="">ไม่ระบุ</option>
                      <option value="ชาย">ชาย</option>
                      <option value="หญิง">หญิง</option>
                      <option value="อื่นๆ">อื่นๆ</option>
                    </NativeSelect>
                  </div>
                  <div>
                    <label className="field-label">E-mail</label>
                    <input type="email" value={infoForm.email} onChange={(e) => setInfoForm((p) => ({ ...p, email: e.target.value }))} className="shadcn-input" />
                  </div>
                  <div>
                    <label className="field-label">เบอร์โทรศัพท์</label>
                    <input value={infoForm.phone} onChange={(e) => setInfoForm((p) => ({ ...p, phone: e.target.value }))} className="shadcn-input" />
                  </div>
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
              <div className="flex items-center gap-2.5 text-slate-900 font-bold text-sm">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <Briefcase className="w-4 h-4" aria-hidden="true" />
                </div>
                <span>ข้อมูลการเป็นพนักงาน</span>
              </div>
              {!editingInfo ? (
                <dl className="divide-y divide-slate-100 text-sm">
                  <div className="py-3 grid grid-cols-3 gap-2">
                    <dt className="text-slate-500">รหัสพนักงาน</dt>
                    <dd className="col-span-2 font-mono text-slate-900 font-medium">
                      {userDetail.employeeCode || userDetail.username}
                    </dd>
                  </div>
                  <div className="py-3 grid grid-cols-3 gap-2">
                    <dt className="text-slate-500">ตำแหน่ง</dt>
                    <dd className="col-span-2 text-slate-900 font-medium">
                      {userDetail.positionTitle || ROLE_LABELS[userDetail.role] || "ไม่ระบุ"}
                    </dd>
                  </div>
                  <div className="py-3 grid grid-cols-3 gap-2">
                    <dt className="text-slate-500">ประเภทบุคลากร</dt>
                    <dd className="col-span-2 text-slate-800 font-medium">{userDetail.personnelType || "ไม่ระบุ"}</dd>
                  </div>
                  <div className="py-3 grid grid-cols-3 gap-2">
                    <dt className="text-slate-500">ระดับ</dt>
                    <dd className="col-span-2 text-slate-800 font-medium">{userDetail.positionLevel || "ไม่ระบุ"}</dd>
                  </div>
                </dl>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="field-label">รหัสพนักงาน</label>
                    <input value={infoForm.employeeCode} onChange={(e) => setInfoForm((p) => ({ ...p, employeeCode: e.target.value }))} className="shadcn-input" />
                  </div>
                  <div>
                    <label className="field-label">ตำแหน่ง</label>
                    <input value={infoForm.positionTitle} onChange={(e) => setInfoForm((p) => ({ ...p, positionTitle: e.target.value }))} className="shadcn-input" />
                  </div>
                  <div>
                    <label className="field-label">ประเภทบุคลากร</label>
                    <input value={infoForm.personnelType} onChange={(e) => setInfoForm((p) => ({ ...p, personnelType: e.target.value }))} className="shadcn-input" />
                  </div>
                  <div>
                    <label className="field-label">ระดับ</label>
                    <input value={infoForm.positionLevel} onChange={(e) => setInfoForm((p) => ({ ...p, positionLevel: e.target.value }))} className="shadcn-input" />
                  </div>
                </div>
              )}
            </div>
          </div>
        </form>
      )}

      {/* Tab 2: จัดการข้อมูลส่วนบุคคล */}
      {activeTab === "personal" && (
        <form
          onSubmit={handleSaveInfo}
          className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5"
        >
          <h2 className="text-base font-bold text-slate-900">จัดการข้อมูลส่วนบุคคลและสังกัด</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="field-label">ชื่อ-นามสกุล (แสดงผล)</label>
              <input
                value={infoForm.fullname}
                onChange={(e) => setInfoForm((p) => ({ ...p, fullname: e.target.value }))}
                className="shadcn-input"
              />
            </div>
            <div>
              <label className="field-label">อีเมล</label>
              <input
                type="email"
                value={infoForm.email}
                onChange={(e) => setInfoForm((p) => ({ ...p, email: e.target.value }))}
                className="shadcn-input"
              />
            </div>
            <div>
              <label className="field-label">เบอร์โทรศัพท์</label>
              <input
                value={infoForm.phone}
                onChange={(e) => setInfoForm((p) => ({ ...p, phone: e.target.value }))}
                className="shadcn-input"
              />
            </div>
            <div>
              <label className="field-label">สังกัดหน่วยงาน</label>
              <AgencyCombobox
                key={`${infoForm.agencyId}-${agencyOptions.length}`}
                options={agencyOptions}
                value={infoForm.agencyId}
                onChange={(agId) => setInfoForm((p) => ({ ...p, agencyId: agId }))}
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl text-sm font-semibold hover:bg-primary-700 disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Save className="w-4 h-4" aria-hidden="true" />}
              บันทึกข้อมูล
            </button>
          </div>
        </form>
      )}

      {/* Tab 3: จัดการสิทธิ์ */}
      {activeTab === "permissions" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-primary" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">กำหนดบทบาทและสิทธิ์การใช้งาน (RBAC)</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(Object.keys(ROLE_LABELS) as Role[]).map((r) => {
              const selected = roleValue === r;
              return (
                <button
                  key={r}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setRoleValue(r);
                    setExtraRolesValue((prev) => prev.filter((item) => item !== r));
                  }}
                  className={cn(
                    "p-4 rounded-xl border-2 text-left transition-colors flex items-start justify-between gap-3",
                    selected
                      ? "bg-primary-50 border-primary text-primary hover:bg-primary-100"
                      : "bg-white border-slate-200 text-slate-700 hover:border-primary-200",
                  )}
                >
                  <div>
                    <p className="text-sm font-bold">{ROLE_LABELS[r]} ({r})</p>
                    <p className="text-xs text-slate-600 mt-1">{ROLE_DESCRIPTIONS[r]}</p>
                  </div>
                  {selected && <Check className="w-5 h-5 shrink-0" aria-hidden="true" />}
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">บทบาทเพิ่มเติม (ถือได้หลายบทบาท)</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                เลือกบทบาทเสริมสำหรับผู้ใช้งาน 1 คน (เช่น น้องธุรการ + เจ้าหน้าที่ตรวจสอบคำสั่ง)
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(Object.keys(ROLE_LABELS) as Role[])
                .filter((r) => r !== roleValue)
                .map((r) => {
                  const active = extraRolesValue.includes(r);
                  return (
                    <button
                      key={r}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setExtraRolesValue((prev) =>
                          prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r],
                        )
                      }
                      className={cn(
                        "p-3.5 rounded-xl border text-left transition-colors flex items-start justify-between gap-3",
                        active
                          ? "bg-emerald-50 border-emerald-500 text-emerald-900 hover:bg-emerald-100"
                          : "bg-white border-slate-200 text-slate-700 hover:border-slate-300",
                      )}
                    >
                      <div>
                        <p className="text-xs font-bold">{ROLE_LABELS[r]} ({r})</p>
                        <p className="text-xs text-slate-600 mt-0.5">{ROLE_DESCRIPTIONS[r]}</p>
                      </div>
                      {active && <Check className="w-4 h-4 shrink-0 text-emerald-700" aria-hidden="true" />}
                    </button>
                  );
                })}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                patchUser(
                  { role: roleValue, extraRoles: extraRolesValue },
                  "อัปเดตสิทธิ์ผู้ใช้งานแล้ว",
                )
              }
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl text-sm font-semibold hover:bg-primary-700 disabled:opacity-50"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              บันทึกสิทธิ์
            </button>
          </div>
        </div>
      )}

      {/* Tab 4: จัดการสายบังคับบัญชา (เฉพาะเจ้าหน้าที่ ก.ค.ศ.) */}
      {activeTab === "hierarchy" && userDetail.role !== "AGENCY" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-primary" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">จัดการกลุ่มงานและสายบังคับบัญชา</h2>
          </div>
          <div className="max-w-md space-y-2">
            <label htmlFor="user-group-select" className="field-label">กลุ่มงานที่สังกัด</label>
            <NativeSelect
              id="user-group-select"
              value={groupValue}
              onChange={(e) => setGroupValue(e.target.value)}
            >
              <option value="">-- ไม่ระบุกลุ่มงาน --</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.groupName}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Link
              href="/users/staff-agencies"
              className="text-sm font-semibold text-primary hover:underline"
            >
              ไปหน้าจับคู่เจ้าหน้าที่กับเขตพื้นที่/ส่วนราชการ →
            </Link>
            <button
              type="button"
              disabled={saving}
              onClick={() => patchUser({ groupId: groupValue }, "อัปเดตกลุ่มงานเรียบร้อยแล้ว")}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl text-sm font-semibold hover:bg-primary-700 disabled:opacity-50"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              บันทึกสายบังคับบัญชา
            </button>
          </div>
        </div>
      )}

      {/* Tab 5: จัดการบัญชี (Screenshot 2) */}
      {activeTab === "account" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm divide-y divide-slate-100">
          {/* Username (Inline edit) */}
          <div className="px-6 py-5 flex flex-wrap items-center justify-between gap-4">
            <span className="text-sm font-semibold text-slate-800">Username</span>
            {!editUsernameOpen ? (
              <div className="flex items-center gap-4">
                <span className="text-sm font-mono text-slate-700">{userDetail.username}</span>
                <button
                  type="button"
                  onClick={() => {
                    setUsernameDraft(userDetail.username);
                    setEditUsernameOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-white rounded-lg text-xs font-bold hover:bg-primary-700 transition-colors"
                >
                  <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                  แก้ไข
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  aria-label="แก้ไข Username"
                  value={usernameDraft}
                  onChange={(e) => setUsernameDraft(e.target.value)}
                  className="shadcn-input font-mono w-56"
                />
                <button
                  type="button"
                  disabled={saving || !usernameDraft.trim()}
                  onClick={async () => {
                    const validated = validateUsernameUpdate({
                      username: usernameDraft,
                    });
                    if (!validated.success) {
                      error("ข้อมูลไม่ถูกต้อง", validated.firstError);
                      return;
                    }
                    const ok = await patchUser(
                      { username: validated.data.username },
                      "อัปเดต Username แล้ว",
                    );
                    if (ok) setEditUsernameOpen(false);
                  }}
                  className="px-4 py-2 bg-primary text-white rounded-lg text-xs font-bold hover:bg-primary-700 disabled:opacity-50"
                >
                  บันทึก
                </button>
                <button
                  type="button"
                  onClick={() => setEditUsernameOpen(false)}
                  className="px-3 py-2 bg-white border border-slate-300 text-slate-600 rounded-lg text-xs font-bold hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
              </div>
            )}
          </div>

          {/* Password + Email Reset Link (Inline edit & inline link) */}
          <div className="px-6 py-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-sm font-semibold text-slate-800 block">Password</span>
                <span className="text-xs text-slate-500">
                  สามารถแก้ไขรหัสผ่านโดยตรง หรือส่งลิงก์ token เข้าอีเมลเพื่อให้ผู้ใช้ตั้งรหัสผ่านเองได้
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm tracking-widest text-slate-600">••••••••</span>
                <button
                  type="button"
                  disabled={sendingResetLink || !userDetail.email}
                  onClick={handleSendResetLink}
                  title={!userDetail.email ? "ผู้ใช้งานยังไม่มีอีเมล" : "ส่ง token รีเซ็ตรหัสผ่านเข้าอีเมล"}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary-50 text-primary border border-primary-200 rounded-lg text-xs font-bold hover:bg-primary-100 transition-colors disabled:opacity-50"
                >
                  {sendingResetLink ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  ส่งลิงก์ Reset Password ทางอีเมล
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPasswordDraft("");
                    setConfirmPasswordDraft("");
                    setEditPasswordOpen((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-white rounded-lg text-xs font-bold hover:bg-primary-700 transition-colors"
                >
                  <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                  แก้ไข
                </button>
              </div>
            </div>

            {editPasswordOpen && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <p className="text-xs text-slate-600 font-medium">
                  ตั้งรหัสผ่านใหม่ (ต้องมีอย่างน้อย 6 ตัวอักษร ประกอบด้วยตัวพิมพ์ใหญ่ ตัวพิมพ์เล็ก ตัวเลข และสัญลักษณ์)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="field-label">รหัสผ่านใหม่</label>
                    <input
                      type="password"
                      value={passwordDraft}
                      onChange={(e) => setPasswordDraft(e.target.value)}
                      className="shadcn-input"
                    />
                  </div>
                  <div>
                    <label className="field-label">ยืนยันรหัสผ่านใหม่</label>
                    <input
                      type="password"
                      value={confirmPasswordDraft}
                      onChange={(e) => setConfirmPasswordDraft(e.target.value)}
                      className="shadcn-input"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditPasswordOpen(false)}
                    className="px-4 py-2 bg-white border border-slate-300 text-slate-600 rounded-lg text-xs font-bold hover:bg-slate-50"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="button"
                    disabled={saving || !passwordDraft || passwordDraft !== confirmPasswordDraft}
                    onClick={async () => {
                      const validated = validateAdminSetPassword({
                        password: passwordDraft,
                        confirmPassword: confirmPasswordDraft,
                      });
                      if (!validated.success) {
                        error("รหัสผ่านไม่ถูกต้อง", validated.firstError);
                        return;
                      }
                      const ok = await patchUser(
                        { password: validated.data.password },
                        "ตั้งรหัสผ่านใหม่เรียบร้อยแล้ว",
                      );
                      if (ok) setEditPasswordOpen(false);
                    }}
                    className="px-4 py-2 bg-primary text-white rounded-lg text-xs font-bold hover:bg-primary-700 disabled:opacity-50"
                  >
                    บันทึกรหัสผ่าน
                  </button>
                </div>
              </div>
            )}

            {resetLinkModal && (
              <div className="p-4 rounded-xl bg-primary-50 border border-primary-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-primary font-bold text-xs">
                    <KeyRound className="w-4 h-4" aria-hidden="true" />
                    <span>ลิงก์ตั้งรหัสผ่านใหม่สำหรับ {resetLinkModal.email} (ใช้ได้ 24 ชั่วโมง)</span>
                  </div>
                  <button
                    type="button"
                    aria-label="ปิดกล่องลิงก์รีเซ็ตรหัสผ่าน"
                    onClick={() => setResetLinkModal(null)}
                    className="text-slate-500 hover:text-slate-700"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
                {resetLinkModal.resetLink && (
                  <div className="p-2.5 bg-white border border-primary-200 rounded-lg flex items-center justify-between gap-2">
                    <code className="text-xs text-slate-800 break-all">{resetLinkModal.resetLink}</code>
                    <button
                      type="button"
                      aria-label="คัดลอกลิงก์"
                      onClick={() => {
                        navigator.clipboard.writeText(resetLinkModal.resetLink || "");
                        success("คัดลอกลิงก์แล้ว");
                      }}
                      className="p-1.5 rounded-lg hover:bg-primary-50 text-slate-600 hover:text-primary shrink-0"
                    >
                      <Copy className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 2FA / MFA */}
          <div className="px-6 py-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-sm font-semibold text-slate-800 block">ยืนยันตัวตนสองชั้น (2FA / MFA)</span>
              <span className="text-xs text-slate-500">
                ปลดล็อก MFA / 2FA กรณีผู้ใช้เปลี่ยนอุปกรณ์หรือไม่สามารถยืนยันตัวตนได้
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={!userDetail.twoFactorEnabled || disabling2FA}
                onClick={handleDisable2FA}
                className={cn(
                  "inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors",
                  userDetail.twoFactorEnabled
                    ? "bg-primary text-white hover:bg-primary-700"
                    : "bg-primary-50 text-primary/60 border border-primary-200 cursor-not-allowed",
                )}
              >
                {disabling2FA ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <LockOpen className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                ปลด 2FA
              </button>
              <span className="text-xs font-medium text-slate-500">
                {userDetail.twoFactorEnabled ? "เปิดใช้งาน 2FA อยู่" : "ยังไม่ได้ตั้งค่า 2FA"}
              </span>
            </div>
          </div>

          {/* Active toggle */}
          <div className="px-6 py-5 flex flex-wrap items-center justify-between gap-4">
            <span className="text-sm font-semibold text-slate-800">การใช้งาน</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                role="switch"
                aria-checked={userDetail.isActive}
                aria-label="เปิดปิดการใช้งานบัญชี"
                disabled={saving}
                onClick={() =>
                  patchUser(
                    { isActive: !userDetail.isActive },
                    !userDetail.isActive ? "เปิดการใช้งานบัญชีแล้ว" : "ปิดการใช้งานบัญชีแล้ว",
                  )
                }
                className={cn(
                  "relative inline-flex h-7 w-12 items-center rounded-full transition-colors",
                  userDetail.isActive ? "bg-primary" : "bg-slate-300",
                )}
              >
                <span
                  className={cn(
                    "inline-block h-5 w-5 transform rounded-full bg-white transition-transform",
                    userDetail.isActive ? "translate-x-6" : "translate-x-1",
                  )}
                />
              </button>
              <span className="text-sm font-semibold text-slate-700 w-10">
                {userDetail.isActive ? "เปิด" : "ปิด"}
              </span>
            </div>
          </div>

          {/* Must change password on first login */}
          <div className="px-6 py-5 flex flex-wrap items-center justify-between gap-4">
            <span className="text-sm font-semibold text-slate-800">
              ตั้งค่าเปลี่ยนรหัส (เมื่อมีการ login ครั้งแรก)
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={userDetail.mustChangePassword}
              aria-label="ตั้งค่าบังคับเปลี่ยนรหัสผ่านเมื่อเข้าสู่ระบบครั้งแรก"
              disabled={saving}
              onClick={() =>
                patchUser(
                  { mustChangePassword: !userDetail.mustChangePassword },
                  "อัปเดตการบังคับเปลี่ยนรหัสผ่านแล้ว",
                )
              }
              className={cn(
                "inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold border transition-colors",
                userDetail.mustChangePassword
                  ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                  : "bg-rose-50 text-rose-700 border-rose-300",
              )}
            >
              {userDetail.mustChangePassword ? "ON" : "OFF"}
            </button>
          </div>

          {/* Passkey (Passwordless) */}
          <div className="px-6 py-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Fingerprint className="w-5 h-5 text-primary mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <span className="text-sm font-semibold text-slate-800 block">
                  ตั้งค่า Passkey (เข้าใช้งานแบบ Passwordless แทนรหัสผ่าน)
                </span>
                <span className="text-xs text-slate-500">
                  เปิดหรือปิดสิทธิ์การใช้ Passkey / Biometric เพื่อลงชื่อเข้าใช้ระบบแทนรหัสผ่าน
                </span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                role="switch"
                aria-checked={userDetail.passkeyEnabled}
                aria-label="เปิดปิด Passkey Passwordless"
                disabled={saving}
                onClick={() =>
                  patchUser(
                    { passkeyEnabled: !userDetail.passkeyEnabled },
                    !userDetail.passkeyEnabled ? "เปิดใช้งาน Passkey แล้ว" : "ปิดใช้งาน Passkey แล้ว",
                  )
                }
                className={cn(
                  "relative inline-flex h-7 w-12 items-center rounded-full transition-colors",
                  userDetail.passkeyEnabled ? "bg-primary" : "bg-slate-300",
                )}
              >
                <span
                  className={cn(
                    "inline-block h-5 w-5 transform rounded-full bg-white transition-transform",
                    userDetail.passkeyEnabled ? "translate-x-6" : "translate-x-1",
                  )}
                />
              </button>
              <span className="text-sm font-semibold text-slate-700 w-10">
                {userDetail.passkeyEnabled ? "เปิด" : "ปิด"}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
