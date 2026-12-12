import { cn } from "@/lib/utils";
import type { OrderStatus } from "@/types/enums";

export const ORDER_PIPELINE: { status: OrderStatus; label: string; number: number }[] = [
  { status: "RECEIVED", label: "รับเรื่อง", number: 1 },
  { status: "AUDITING", label: "กำลังตรวจ", number: 2 },
  { status: "AUDIT_FINISHED", label: "ตรวจเสร็จ", number: 3 },
  { status: "REQUESTING_INFO", label: "ขอข้อมูลเพิ่ม", number: 4 },
  { status: "INFO_RECEIVED", label: "ได้ข้อมูลแล้ว", number: 5 },
  { status: "WAITING_APPROVAL", label: "รออนุมัติ", number: 6 },
  { status: "PROPOSED", label: "เสนอ ก.ค.ศ.", number: 7 },
];

type StepAppearance = "done" | "current" | "waiting" | "pending";

function getAppearance(stepStatus: OrderStatus, currentStatus: OrderStatus): StepAppearance {
  const currentIndex = ORDER_PIPELINE.findIndex((s) => s.status === currentStatus);
  const stepIndex = ORDER_PIPELINE.findIndex((s) => s.status === stepStatus);
  if (currentIndex === -1 || stepIndex === -1) return "pending";
  if (stepIndex < currentIndex) return "done";
  if (stepIndex === currentIndex) {
    return currentStatus === "WAITING_APPROVAL" || currentStatus === "REQUESTING_INFO"
      ? "waiting"
      : "current";
  }
  return "pending";
}

export function StageStepper({ currentStatus }: { currentStatus: OrderStatus }) {
  return (
    <ol aria-label="ขั้นตอนการดำเนินงาน" className="flex flex-wrap items-start gap-2 sm:gap-0">
      {ORDER_PIPELINE.map((step, index) => {
        const appearance = getAppearance(step.status, currentStatus);
        return (
          <li key={step.status} className="flex min-w-0 flex-1 items-start">
            <div className="flex min-w-0 flex-col items-center gap-1.5 text-center">
              <span
                aria-current={appearance === "current" || appearance === "waiting" ? "step" : undefined}
                className={cn(
                  "grid size-8 place-items-center rounded-full text-xs font-bold tabular-nums",
                  appearance === "current" && "size-10 bg-primary text-primary-foreground",
                  appearance === "waiting" && "size-10 bg-accent-yellow text-accent-yellow-foreground",
                  appearance === "done" && "bg-accent-teal text-accent-teal-foreground",
                  appearance === "pending" && "border border-border bg-card text-muted-foreground",
                )}
              >
                {step.number}
              </span>
              <span
                className={cn(
                  "max-w-20 text-[11px] leading-tight",
                  appearance === "current" || appearance === "waiting"
                    ? "font-semibold text-foreground"
                    : "text-muted-foreground",
                )}
              >
                ({step.number}) {step.label}
              </span>
            </div>
            {index < ORDER_PIPELINE.length - 1 && (
              <span
                aria-hidden
                className={cn(
                  "mt-4 hidden h-0.5 flex-1 sm:block",
                  appearance === "done" ? "bg-accent-teal" : "bg-border",
                )}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
