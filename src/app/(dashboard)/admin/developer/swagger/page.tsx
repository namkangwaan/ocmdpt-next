"use client";

import { cn } from "@/lib/utils";
import { 
  ExternalLink, 
  Server, 
  Terminal,
  Globe,
  Zap,
  Lock,
  ChevronRight,
  BookOpen,
  FileCode,
  Copy,
  Check
} from "lucide-react";
import { useState, FC, SVGProps } from "react";

// --- API Schema Definitions ---
interface Endpoint {
  method: "GET" | "POST" | "PUT" | "DELETE" | "PATCH";
  path: string;
  title: string;
  desc: string;
  protected?: boolean;
  request?: string;
}

interface APIService {
  id: string;
  name: string;
  icon: FC<SVGProps<SVGSVGElement>>;
  baseUrl: string;
  version: string;
  endpoints: Record<string, Endpoint[]>;
}

const SERVICES: APIService[] = [
  {
    id: "core",
    name: "oCMD Platform API",
    icon: Globe,
    baseUrl: "http://localhost:8090/api",
    version: "v1.0.0",
    endpoints: {
      "Authentication": [
        {
          method: "POST",
          path: "/auth/login",
          title: "Login",
          desc: "ตรวจสอบสิทธิ์ผู้ใช้งานและรับ JWT Cookie",
          request: `{ "username": "admin", "password": "..." }`
        },
        {
          method: "POST",
          path: "/auth/logout",
          title: "Logout",
          desc: "ล้างเซสชันและทำลายโทเค็น",
        },
        {
          method: "GET",
          path: "/auth/me",
          title: "Get Profile",
          desc: "ดึงข้อมูลโปรไฟล์ของผู้ใช้งานปัจจุบัน",
          protected: true
        }
      ],
      "Orders Management": [
        {
          method: "GET",
          path: "/orders",
          title: "List Orders",
          desc: "รายการคำสั่งทั้งหมด (รองรับการค้นหาและกรอง)",
          protected: true
        },
        {
          method: "POST",
          path: "/orders",
          title: "Create Order",
          desc: "ลงรับคำสั่งใหม่เข้าระบบ",
          protected: true,
          request: `{ "orderNo": "123/67", "subject": "..." }`
        }
      ],
      "Admin Services": [
        {
          method: "GET",
          path: "/admin/logs",
          title: "Audit Logs",
          desc: "ตรวจสอบประวัติการใช้งานระบบ (Admin Only)",
          protected: true
        },
        {
          method: "GET",
          path: "/admin/metrics",
          title: "System Metrics",
          desc: "ข้อมูลสุขภาพของระบบ Server/DB",
          protected: true
        }
      ]
    }
  },
  {
    id: "notifications",
    name: "Messaging & Real-time",
    icon: Zap,
    baseUrl: "http://localhost:8090/api",
    version: "v1.0.0",
    endpoints: {
      "Push Notifications": [
        {
          method: "POST",
          path: "/notifications/subscribe",
          title: "Subscribe Push",
          desc: "ลงทะเบียนรับการแจ้งเตือนผ่าน Browser (Web Push)",
          protected: true,
          request: `{ "endpoint": "...", "keys": { "p256dh": "...", "auth": "..." } }`
        }
      ],
      "WebSockets": [
        {
          method: "GET",
          path: "/ws",
          title: "Real-time Gateway",
          desc: "เชื่อมต่อ WebSocket เพื่อรับเหตุการณ์สด (Events)",
          protected: true
        }
      ]
    }
  }
];

export default function APIPortalPage() {
  const [selectedService, setSelectedService] = useState(SERVICES[0]);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"portal" | "swagger">("portal");

  const handleCopy = (path: string) => {
    navigator.clipboard.writeText(path);
    setCopiedPath(path);
    setTimeout(() => setCopiedPath(null), 2000);
  };

  if (viewMode === "swagger") {
    return (
      <div className="h-full flex flex-col space-y-4 animate-in fade-in duration-500">
        <div className="flex items-center justify-between">
          <button 
            onClick={() => setViewMode("portal")}
            className="flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-primary transition-colors"
          >
            <ChevronRight className="w-4 h-4 rotate-180" aria-hidden="true" /> กลับสู่ Portal
          </button>
          <a
            href="/swagger/index.html"
            target="_blank"
            className="px-4 py-2 bg-primary text-white rounded-lg font-bold text-xs hover:bg-primary-700 transition-all flex items-center gap-2"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" /> เปิดหน้าต่างใหม่
          </a>
        </div>
        <div className="flex-1 min-h-[800px] bg-white rounded-2xl border border-slate-200 shadow-premium overflow-hidden">
          <iframe src="/swagger/index.html" className="w-full h-full border-none" title="Swagger UI" />
        </div>
      </div>
    );
  }

  return (
    <div className="animate-in space-y-8 pb-20">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold text-primary uppercase tracking-wider mb-1">Developer Resources</p>
          <h1 className="text-3xl font-bold font-display text-slate-900 tracking-tight">
            API Documentation Portal
          </h1>
          <p className="text-slate-500 text-sm font-medium mt-0.5">
            จัดการและทดสอบ API Endpoints ทั้งหมดในระบบ
          </p>
        </div>
        <button 
          onClick={() => setViewMode("swagger")}
          className="px-5 py-2.5 bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-xl font-bold text-xs hover:bg-emerald-100 transition-all flex items-center gap-2"
        >
          <Terminal className="w-4 h-4" aria-hidden="true" /> Developer Mode (Swagger)
        </button>
      </div>

      <div className="flex gap-8 items-start">
        {/* Left Sidebar: API Services */}
        <div className="w-64 shrink-0 bg-white rounded-2xl border border-slate-200 shadow-premium overflow-hidden sticky top-4">
          <div className="px-6 py-5 border-b border-slate-100 bg-slate-50/50">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-primary rounded-lg flex items-center justify-center text-white shadow-sm" aria-hidden="true">
                <Server className="w-5 h-5" />
              </div>
              <p className="text-xs font-bold text-slate-900">API Services</p>
            </div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-tight mt-4">Select service to view</p>
          </div>
          <nav className="p-3 space-y-1">
            {SERVICES.map((srv) => (
              <button
                key={srv.id}
                onClick={() => setSelectedService(srv)}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all duration-200 text-left group",
                  selectedService.id === srv.id
                    ? "bg-white border border-slate-200 shadow-md text-primary"
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-700 border border-transparent"
                )}
                aria-pressed={selectedService.id === srv.id}
              >
                <srv.icon className={cn("w-4 h-4 transition-transform group-hover:scale-110", selectedService.id === srv.id ? "text-primary" : "text-slate-400")} aria-hidden="true" />
                <span className="text-xs font-bold truncate">{srv.name}</span>
              </button>
            ))}
          </nav>
        </div>

        {/* Right Content: Documentation */}
        <div className="flex-1 min-w-0 space-y-8">
          {/* Service Banner */}
          <div className="bg-white rounded-2xl p-8 border border-slate-200 shadow-premium relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -mr-16 -mt-16 group-hover:scale-110 transition-transform duration-700" aria-hidden="true" />
            <div className="relative flex items-center justify-between">
              <div className="flex items-center gap-6">
                <div className="w-16 h-16 bg-primary-50 rounded-2xl flex items-center justify-center text-primary shadow-inner" aria-hidden="true">
                  <selectedService.icon className="w-8 h-8" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-slate-900 tracking-tight">{selectedService.name}</h2>
                  <div className="flex items-center gap-3 mt-1">
                    <code className="px-2 py-0.5 bg-slate-100 rounded text-xs font-mono text-slate-500">{selectedService.baseUrl}</code>
                    <span className="w-1 h-1 rounded-full bg-slate-300" />
                    <span className="text-xs font-bold text-slate-400">{selectedService.version}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button className="flex items-center gap-2 px-4 py-2 bg-emerald-500 text-white rounded-lg font-bold text-xs uppercase tracking-tight hover:bg-emerald-600 shadow-sm transition-all active:scale-95">
                  <Terminal className="w-3.5 h-3.5" aria-hidden="true" /> Swagger
                </button>
                <button className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg font-bold text-xs uppercase tracking-tight hover:bg-blue-700 shadow-sm transition-all active:scale-95">
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" /> Redoc
                </button>
                <button className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg font-bold text-xs uppercase tracking-tight hover:bg-primary-700 shadow-sm transition-all active:scale-95">
                  <FileCode className="w-3.5 h-3.5" aria-hidden="true" /> OpenAPI
                </button>
              </div>
            </div>
          </div>

          {/* Endpoints Sections */}
          {Object.entries(selectedService.endpoints).map(([section, endpoints]) => (
            <div key={section} className="space-y-4">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 px-2">
                <div className="w-1.5 h-6 bg-primary rounded-full" aria-hidden="true" />
                {section}
              </h3>
              <div className="space-y-4">
                {endpoints.map((ep) => (
                  <div key={ep.path} className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden flex flex-col md:flex-row group hover:border-primary/20 transition-all duration-300">
                    {/* Details Column */}
                    <div className="flex-1 p-6 space-y-4">
                      <div className="flex items-center gap-3">
                        <span className={cn(
                          "px-2.5 py-1 rounded-lg text-xs font-bold uppercase tracking-tight",
                          ep.method === "GET" ? "bg-blue-50 text-blue-600" :
                          ep.method === "POST" ? "bg-emerald-50 text-emerald-600" :
                          ep.method === "PATCH" ? "bg-amber-50 text-amber-600" :
                          "bg-rose-50 text-rose-600"
                        )}>
                          {ep.method}
                        </span>
                        <code className="text-xs font-mono font-bold text-slate-400 group-hover:text-primary transition-colors">{ep.path}</code>
                        {ep.protected && (
                          <span className="flex items-center gap-1 px-2 py-0.5 bg-slate-100 rounded text-xs font-bold text-slate-400 uppercase">
                            <Lock className="w-2.5 h-2.5" aria-hidden="true" /> Protected
                          </span>
                        )}
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900">{ep.title}</h4>
                        <p className="text-xs text-slate-500 mt-1 font-medium leading-relaxed">{ep.desc}</p>
                      </div>
                    </div>

                    {/* Code Example Column (Optional) */}
                    <div className="w-full md:w-[320px] bg-slate-50 border-t md:border-t-0 md:border-l border-slate-200 p-6 flex flex-col relative">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-tight">Request Example</span>
                        <button 
                          onClick={() => handleCopy(ep.request || ep.path)}
                          className="text-slate-500 hover:text-primary transition-colors"
                          aria-label="คัดลอกตัวอย่าง Request"
                        >
                          {copiedPath === (ep.request || ep.path) ? <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                        </button>
                      </div>
                      <div className="flex-1 font-mono text-xs text-slate-800 overflow-x-auto whitespace-pre">
                        {ep.request || `// No payload required\n// Call ${ep.method} to path`}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
