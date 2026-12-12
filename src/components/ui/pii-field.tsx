"use client";

import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Copy, Eye, EyeOff } from "lucide-react";
import { useState } from "react";

interface PIIFieldProps {
  value: string; // The actual decrypted PII (available after API call)
  aliasCode: string; // The pseudonymized IDCard_CODE (always safe to show)
  label?: string;
  className?: string;
  onReveal?: () => void | Promise<void>;
}

export function PIIField({
  value,
  aliasCode,
  label,
  className,
  onReveal,
}: PIIFieldProps) {
  const [show, setShow] = useState(false);
  const { info } = useToast();

  const copyToClipboard = () => {
    navigator.clipboard.writeText(value);
    info("คัดลอกข้อมูลแล้ว", "เลขบัตรประจำตัวประชาชนถูกคัดลอกไปยัง Clipboard");
  };

  return (
    <div className={cn("space-y-1.5", className)}>
      {label && (
        <label className="text-xs font-medium text-slate-400 ml-1">
          {label}
        </label>
      )}
      <div className="flex items-center gap-2 p-3 bg-slate-50 border border-slate-100 rounded-lg group transition-colors focus-within:ring-2 focus-within:ring-primary/10">
        <code className="flex-1 text-sm font-mono font-bold text-slate-700 tracking-wider">
          {show ? value : aliasCode}
        </code>

        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={() => {
              if (!show) void onReveal?.();
              setShow(!show);
            }}
            className="p-1.5 text-slate-400 hover:text-primary hover:bg-white rounded-lg transition-colors"
            title={show ? "ซ่อนข้อมูล" : "แสดงข้อมูลจริง"}
          >
            {show ? (
              <EyeOff className="w-4 h-4" />
            ) : (
              <Eye className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={copyToClipboard}
            className="p-1.5 text-slate-400 hover:text-primary hover:bg-white rounded-lg transition-colors"
            title="คัดลอกเลขบัตรจริง"
          >
            <Copy className="w-4 h-4" />
          </button>
        </div>
      </div>
      {!show && (
        <p className="text-[11px] font-medium text-slate-300 ml-1">
          Showing pseudonymized code for privacy
        </p>
      )}
    </div>
  );
}
