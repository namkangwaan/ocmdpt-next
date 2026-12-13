import "@fontsource/noto-sans-thai-looped/400.css";
import "@fontsource/noto-sans-thai-looped/500.css";
import "@fontsource/noto-sans-thai-looped/600.css";
import "@fontsource/noto-sans-thai-looped/700.css";

import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ToastContainer } from "@/hooks/use-toast";
import { PWALogic } from "@/components/layout/pwa-logic";

export const metadata: Metadata = {
  title: "oCMD Platform — สำนักงาน ก.ค.ศ.",
  description: "ระบบกำกับ ติดตาม ตรวจสอบ การบริหารงานบุคคล สำนักงาน ก.ค.ศ.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "oCMDPT",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#1d4ed8",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" suppressHydrationWarning>
      <body
        className="min-h-screen bg-background text-foreground antialiased"
        suppressHydrationWarning
      >
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-slate-900 focus:shadow-md focus:ring-2 focus:ring-primary"
        >
          ข้ามไปเนื้อหาหลัก
        </a>
        {children}
        <ToastContainer />
        <PWALogic />
      </body>
    </html>
  );
}
