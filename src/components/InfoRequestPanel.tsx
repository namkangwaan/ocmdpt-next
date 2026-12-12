"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileDown,
  FilePlus2,
  Loader2,
  MessageSquarePlus,
  Send,
  ShieldAlert,
  Trash2,
  XCircle,
} from "lucide-react";
import { FileUpload } from "@/components/ui/file-upload";
import { useToast } from "@/hooks/use-toast";
import { formatThaiDateTime } from "@/lib/utils/thai-date";
import {
  validateCreateInfoRequest,
  validateRespondInfoRequest,
  validateReviewInfoRequest,
} from "@/lib/validation/order";
import { cn } from "@/lib/utils";
import type { OrderStatus, Role } from "@/types/enums";

export type InfoRequestStatus =
  | "PENDING_HEAD"
  | "APPROVED_SENT"
  | "REJECTED"
  | "RESPONDED";

export interface InfoRequestRecord {
  id: string;
  orderId: string;
  requestedById: string;
  requestedBy?: { id: string; fullname: string; role?: string } | null;
  requestNote: string;
  evidenceRef?: string;
  status: InfoRequestStatus;
  reviewedById?: string | null;
  reviewedBy?: { id: string; fullname: string; role?: string } | null;
  reviewNote?: string;
  reviewedAt?: string | null;
  respondedById?: string | null;
  respondedBy?: { id: string; fullname: string; role?: string } | null;
  responseNote?: string;
  responseAttachmentTokens?: string[];
  respondedAt?: string | null;
  createdAt: string;
}

const REQUEST_STATUS_BADGES: Record<
  InfoRequestStatus,
  { label: string; className: string }
> = {
  PENDING_HEAD: {
    label: "รออนุมัติจากหัวหน้ากลุ่ม",
    className: "bg-amber-50 text-amber-800 border-amber-200",
  },
  APPROVED_SENT: {
    label: "ส่งแจ้งหน่วยงานแล้ว (รอตอบกลับ)",
    className: "bg-sky-50 text-sky-800 border-sky-200",
  },
  REJECTED: {
    label: "หัวหน้ากลุ่มไม่อนุมัติ",
    className: "bg-rose-50 text-rose-700 border-rose-200",
  },
  RESPONDED: {
    label: "หน่วยงานตอบกลับแล้ว",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
};

interface InfoRequestPanelProps {
  orderId: string;
  orderStatus: OrderStatus;
  userRole: Role;
  isAssignedStaff: boolean;
  requests: InfoRequestRecord[];
  onUpdated: () => Promise<void> | void;
}

export function InfoRequestPanel({
  orderId,
  orderStatus,
  userRole,
  isAssignedStaff,
  requests,
  onUpdated,
}: InfoRequestPanelProps) {
  const { success, error } = useToast();

  const [requestNote, setRequestNote] = useState("");
  const [evidenceRef, setEvidenceRef] = useState("");
  const [submittingReq, setSubmittingReq] = useState(false);

  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const [responseNote, setResponseNote] = useState("");
  const [attachmentTokens, setAttachmentTokens] = useState<string[]>([]);
  const [uploadKey, setUploadKey] = useState(0);
  const [respondingId, setRespondingId] = useState<string | null>(null);

  const hasOpenRequest = requests.some(
    (r) => r.status === "PENDING_HEAD" || r.status === "APPROVED_SENT",
  );
  const canStaffCreate =
    isAssignedStaff &&
    !hasOpenRequest &&
    (orderStatus === "AUDITING" ||
      orderStatus === "AUDIT_FINISHED" ||
      orderStatus === "INFO_RECEIVED");

  const canHeadReview = userRole === "HEAD" || userRole === "ADMIN";
  const isAgency = userRole === "AGENCY";

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const validated = validateCreateInfoRequest({ requestNote, evidenceRef });
    if (!validated.success) {
      error("กรุณาระบุข้อความ", validated.firstError);
      return;
    }
    setSubmittingReq(true);
    try {
      const res = await fetch(`/api/orders/${orderId}/info-requests`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify(validated.data),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        success("ส่งคำขออนุมัติแล้ว", data.message || "ส่งคำขอให้หัวหน้ากลุ่มพิจารณาอนุมัติแล้ว");
        setRequestNote("");
        setEvidenceRef("");
        await onUpdated();
      } else {
        error("ส่งคำขอไม่สำเร็จ", data.message || "ไม่สามารถบันทึกคำขอได้");
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถติดต่อเซิร์ฟเวอร์ได้");
    } finally {
      setSubmittingReq(false);
    }
  };

  const handleReview = async (reqId: string, decision: "APPROVE" | "REJECT") => {
    const validated = validateReviewInfoRequest({
      decision,
      reviewNote: reviewNotes[reqId] ?? "",
    });
    if (!validated.success) {
      error("กรุณาระบุสาเหตุ", validated.firstError);
      return;
    }
    setReviewingId(reqId);
    try {
      const res = await fetch(`/api/orders/${orderId}/info-requests/${reqId}/review`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify(validated.data),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        success(
          decision === "APPROVE" ? "อนุมัติส่งคำขอแล้ว" : "ไม่อนุมัติคำขอแล้ว",
          data.message,
        );
        setReviewNotes((prev) => ({ ...prev, [reqId]: "" }));
        await onUpdated();
      } else {
        error("ดำเนินการไม่สำเร็จ", data.message || "ไม่สามารถบันทึกผลการพิจารณาได้");
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถติดต่อเซิร์ฟเวอร์ได้");
    } finally {
      setReviewingId(null);
    }
  };

  const handleRespond = async (reqId: string, e: React.FormEvent) => {
    e.preventDefault();
    const validated = validateRespondInfoRequest({
      responseNote,
      attachmentTokens,
    });
    if (!validated.success) {
      error("กรุณาระบุเหตุผลชี้แจง", validated.firstError);
      return;
    }
    setRespondingId(reqId);
    try {
      const res = await fetch(`/api/orders/${orderId}/info-requests/${reqId}/respond`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify(validated.data),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        success("ส่งข้อมูลเพิ่มเติมสำเร็จ", "ส่งคำชี้แจงและแจ้งเตือนเจ้าหน้าที่และหัวหน้ากลุ่มแล้ว");
        setResponseNote("");
        setAttachmentTokens([]);
        setUploadKey((k) => k + 1);
        await onUpdated();
      } else {
        error("ส่งคำชี้แจงไม่สำเร็จ", data.message || "ไม่สามารถส่งคำชี้แจงได้");
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถติดต่อเซิร์ฟเวอร์ได้");
    } finally {
      setRespondingId(null);
    }
  };

  if (requests.length === 0 && !canStaffCreate) {
    return null;
  }

  return (
    <section
      id="info-request"
      aria-labelledby="info-request-heading"
      className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3
          id="info-request-heading"
          className="text-sm font-bold text-primary flex items-center gap-2"
        >
          <MessageSquarePlus className="w-4 h-4 text-primary" aria-hidden="true" />
          คำขอข้อมูลเพิ่มเติมจากหน่วยงาน (Info Request)
        </h3>
        {requests.length > 0 && (
          <span className="text-xs font-semibold text-slate-500">
            {requests.length} รายการ
          </span>
        )}
      </div>

      {/* STAFF: Create new info request requiring HEAD approval */}
      {canStaffCreate && (
        <form
          onSubmit={handleCreateRequest}
          className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5 space-y-4"
        >
          <div>
            <p className="text-xs font-bold text-amber-900">
              สร้างคำขอข้อมูลเพิ่มเติมส่งถึงหน่วยงาน (ต้องได้รับการอนุมัติจากหัวหน้ากลุ่มก่อนส่ง)
            </p>
            <p className="text-xs text-amber-800 mt-0.5">
              ระบุประเด็นที่ไม่ชัดเจนและข้อพิจารณาตามหลักฐานเอกสารเพื่อให้หัวหน้ากลุ่มตรวจสอบ
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="info-req-note" className="text-xs font-bold text-slate-700 block">
              ความประสงค์และข้อพิจารณาตามหลักฐานเอกสาร{" "}
              <span className="text-rose-600" aria-hidden="true">*</span>
            </label>
            <textarea
              id="info-req-note"
              rows={3}
              required
              value={requestNote}
              onChange={(e) => setRequestNote(e.target.value)}
              placeholder="ระบุรายละเอียดที่ไม่ชัดเจนหรือเอกสารหลักฐานที่ต้องการให้หน่วยงานชี้แจง/ส่งเพิ่มเติม..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="info-req-evidence" className="text-xs font-bold text-slate-700 block">
              อ้างอิงหลักฐาน / ข้อพิจารณาจากเอกสาร (ถ้ามี)
            </label>
            <input
              id="info-req-evidence"
              type="text"
              value={evidenceRef}
              onChange={(e) => setEvidenceRef(e.target.value)}
              placeholder="เช่น หน้าที่ 2 ข้อ 3, บัญชีแนบท้ายคำสั่ง..."
              className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100"
            />
          </div>

          <button
            type="submit"
            disabled={submittingReq}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-700 transition-colors disabled:opacity-50"
          >
            {submittingReq ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="w-4 h-4" aria-hidden="true" />
            )}
            ส่งคำขอให้หัวหน้ากลุ่มอนุมัติ
          </button>
        </form>
      )}

      {/* History & Action Cards */}
      <div className="space-y-4">
        {requests.map((req) => {
          const badge = REQUEST_STATUS_BADGES[req.status] ?? REQUEST_STATUS_BADGES.PENDING_HEAD;
          return (
            <div
              key={req.id}
              className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                  <Clock className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  <span>ผู้ขอ: {req.requestedBy?.fullname || "เจ้าหน้าที่ผู้ตรวจสอบ"}</span>
                  <span className="text-slate-400 font-normal">
                    · {formatThaiDateTime(req.createdAt)}
                  </span>
                </div>
                <span
                  className={cn(
                    "inline-flex items-center px-2.5 py-1 rounded-lg border text-xs font-bold",
                    badge.className,
                  )}
                >
                  {badge.label}
                </span>
              </div>

              <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-2">
                <p className="text-xs font-bold text-slate-500">ความประสงค์และข้อพิจารณา</p>
                <p className="text-sm text-slate-900 whitespace-pre-wrap leading-relaxed">
                  {req.requestNote}
                </p>
                {req.evidenceRef && (
                  <p className="text-xs text-slate-600 pt-1 border-t border-slate-100">
                    <span className="font-bold">หลักฐานอ้างอิง:</span> {req.evidenceRef}
                  </p>
                )}
              </div>

              {/* HEAD Review Outcome (Approved / Rejected) */}
              {req.status === "REJECTED" && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 space-y-1">
                  <p className="text-xs font-bold text-rose-800 flex items-center gap-1.5">
                    <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    หัวหน้ากลุ่มไม่อนุมัติ ({req.reviewedBy?.fullname || "หัวหน้ากลุ่ม"})
                  </p>
                  <p className="text-sm text-rose-900 whitespace-pre-wrap">{req.reviewNote}</p>
                </div>
              )}

              {req.status !== "PENDING_HEAD" && req.status !== "REJECTED" && req.reviewedBy && (
                <p className="text-xs text-slate-500">
                  อนุมัติโดย: <span className="font-bold text-slate-700">{req.reviewedBy.fullname}</span>
                  {req.reviewedAt ? ` · ${formatThaiDateTime(req.reviewedAt)}` : ""}
                  {req.reviewNote ? ` (${req.reviewNote})` : ""}
                </p>
              )}

              {/* HEAD Pending Approval Controls */}
              {req.status === "PENDING_HEAD" && canHeadReview && (
                <div className="rounded-xl border border-primary-200 bg-primary-50/60 p-4 space-y-3">
                  <p className="text-xs font-bold text-primary flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                    การพิจารณาของหัวหน้ากลุ่ม (จำเป็นต้องอนุมัติก่อนส่งถึงหน่วยงาน)
                  </p>
                  <div className="space-y-1.5">
                    <label
                      htmlFor={`review-note-${req.id}`}
                      className="text-xs font-bold text-slate-700 block"
                    >
                      ความเห็น / สาเหตุ (จำเป็นต้องระบุหากไม่อนุมัติ)
                    </label>
                    <input
                      id={`review-note-${req.id}`}
                      type="text"
                      value={reviewNotes[req.id] ?? ""}
                      onChange={(e) =>
                        setReviewNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                      }
                      placeholder="ระบุเหตุผลหรือข้อเสนอแนะ..."
                      className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      disabled={reviewingId === req.id}
                      onClick={() => handleReview(req.id, "APPROVE")}
                      className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-700 transition-colors disabled:opacity-50"
                    >
                      {reviewingId === req.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      )}
                      อนุมัติส่งแจ้งหน่วยงาน (AGENCY)
                    </button>
                    <button
                      type="button"
                      disabled={reviewingId === req.id}
                      onClick={() => handleReview(req.id, "REJECT")}
                      className="inline-flex items-center gap-2 rounded-xl border border-rose-300 bg-white px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 transition-colors disabled:opacity-50"
                    >
                      <XCircle className="w-4 h-4" aria-hidden="true" />
                      ไม่อนุมัติ (Reject)
                    </button>
                  </div>
                </div>
              )}

              {/* AGENCY Response Form (for APPROVED_SENT) */}
              {req.status === "APPROVED_SENT" && isAgency && (
                <form
                  onSubmit={(e) => handleRespond(req.id, e)}
                  className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-4"
                >
                  <div className="flex items-start gap-2.5 text-amber-900">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="text-xs font-bold">
                        ตอบกลับคำขอข้อมูลเพิ่มเติมถึงเจ้าหน้าที่ ก.ค.ศ. และหัวหน้ากลุ่ม
                      </p>
                      <p className="text-xs text-amber-800 mt-0.5">
                        อัปโหลดไฟล์เอกสารเพิ่มเติมและระบุเหตุผลชี้แจงเพื่อส่งกลับเข้าสู่การตรวจสอบ
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor={`agency-resp-${req.id}`}
                      className="text-xs font-bold text-slate-700 block"
                    >
                      เหตุผล / คำชี้แจงเพิ่มเติม{" "}
                      <span className="text-rose-600" aria-hidden="true">*</span>
                    </label>
                    <textarea
                      id={`agency-resp-${req.id}`}
                      rows={3}
                      required
                      value={responseNote}
                      onChange={(e) => setResponseNote(e.target.value)}
                      placeholder="ระบุคำชี้แจงหรือรายละเอียดเอกสารที่ส่งเพิ่มเติม..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100"
                    />
                  </div>

                  <div className="space-y-2">
                    <FileUpload
                      key={uploadKey}
                      label="แนบไฟล์เอกสารเพิ่มเติม (สามารถอัปโหลดได้หลายไฟล์)"
                      accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx"
                      allowedExts={[".pdf", ".jpg", ".jpeg", ".png", ".doc", ".docx", ".xls", ".xlsx"]}
                      helperText="PDF, รูปภาพ, Word, Excel สูงสุด 10MB"
                      onUploadSuccess={(token) => {
                        setAttachmentTokens((prev) =>
                          prev.includes(token) ? prev : [...prev, token],
                        );
                        setUploadKey((k) => k + 1);
                      }}
                      onClear={() => {}}
                    />
                    {attachmentTokens.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-xs font-bold text-slate-600">
                          ไฟล์ที่แนบแล้ว ({attachmentTokens.length} ไฟล์):
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {attachmentTokens.map((token, idx) => (
                            <span
                              key={token}
                              className="inline-flex items-center gap-2 rounded-lg border border-primary-200 bg-white px-3 py-1.5 text-xs font-semibold text-primary"
                            >
                              <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
                              ไฟล์แนบเพิ่มเติม #{idx + 1}
                              <button
                                type="button"
                                aria-label={`ลบไฟล์แนบที่ ${idx + 1}`}
                                onClick={() =>
                                  setAttachmentTokens((prev) => prev.filter((t) => t !== token))
                                }
                                className="text-slate-400 hover:text-rose-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={respondingId === req.id}
                    className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-white hover:bg-primary-700 transition-colors disabled:opacity-50"
                  >
                    {respondingId === req.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="w-4 h-4" aria-hidden="true" />
                    )}
                    ส่งคำชี้แจงและเอกสารเพิ่มเติม
                  </button>
                </form>
              )}

              {/* AGENCY Responded Block */}
              {req.status === "RESPONDED" && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      คำชี้แจงตอบกลับจากหน่วยงาน ({req.respondedBy?.fullname || "เจ้าหน้าที่หน่วยงาน"})
                    </p>
                    {req.respondedAt && (
                      <span className="text-xs text-emerald-700">
                        {formatThaiDateTime(req.respondedAt)}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-900 whitespace-pre-wrap leading-relaxed">
                    {req.responseNote}
                  </p>
                  {req.responseAttachmentTokens && req.responseAttachmentTokens.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {req.responseAttachmentTokens.map((token, idx) => (
                        <a
                          key={token}
                          href={`/api/files/download/${token}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition-colors"
                        >
                          <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                          ดาวน์โหลดเอกสารแนบ #{idx + 1}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
