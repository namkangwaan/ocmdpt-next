import type { NextConfig } from "next";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8090";

const isDev = process.env.NODE_ENV === "development";

const nextConfig: NextConfig = {
  experimental: {
    // rule: bundle-barrel-imports — let Next.js auto-optimize barrel imports
    optimizePackageImports: ["lucide-react", "recharts"],
    serverActions: {
      allowedOrigins: ["localhost:3000"],
    },
  },
  // Proxy /api/* to Go backend — no CORS, no token exposure in browser
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${API_URL}/api/:path*`,
      },
      {
        source: "/ws",
        destination: `${API_URL}/ws`,
      },
      {
        source: "/swagger/:path*",
        destination: `${API_URL}/swagger/:path*`,
      },
    ];
  },
  async headers() {
    if (isDev) {
      // Dev: ไม่ cache เลย — F5 เห็นการเปลี่ยนแปลงทันทีเหมือน Ctrl+Shift+R
      return [
        {
          source: "/:path*",
          headers: [{ key: "Cache-Control", value: "no-store" }],
        },
      ];
    }
    // Production: static assets ใช้ content hash → cache ได้ตลอดกาล
    // pages/api ใช้ must-revalidate เพื่อตรวจสอบกับ server ก่อนใช้ cache
    return [
      {
        source: "/_next/static/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        source: "/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=0, must-revalidate" }],
      },
    ];
  },
};

export default nextConfig;
