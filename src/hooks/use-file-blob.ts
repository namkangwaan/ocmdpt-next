"use client";

import { useEffect, useState } from "react";

export type FilePreviewKind = "pdf" | "image" | "other";

export type FileBlobError = "forbidden" | "notFound" | "failed";

export interface FileBlobState {
  /** blob: URL for the downloaded file, null until ready. */
  url: string | null;
  /** null while loading or when `error` is set. */
  kind: FilePreviewKind | null;
  /** Why the file could not be loaded (permission, missing, or network/server). */
  error: FileBlobError | null;
}

interface Loaded {
  key: string;
  url: string | null;
  kind: FilePreviewKind | null;
  error: FileBlobError | null;
}

/**
 * Downloads a stored file through the (attachment-only) download endpoint and exposes it as a
 * blob: URL for in-page preview. The API never serves documents inline; the browser renders the
 * local blob instead, so the API origin never executes document content.
 */
export function useFileBlob(token: string, reloadKey = 0): FileBlobState {
  const key = `${token}:${reloadKey}`;
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    let objectUrl: string | null = null;

    (async () => {
      try {
        let res: Response | null = null;
        // The API rate-limits per IP (429); a page load fires many requests at once, so retry briefly.
        for (let attempt = 0; attempt < 4; attempt++) {
          res = await fetch(`/api/files/download/${encodeURIComponent(token)}`, {
            credentials: "include",
            signal: controller.signal,
          });
          if (res.status !== 429) break;
          await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
          if (controller.signal.aborted) return;
        }
        if (!res || !res.ok) {
          const status = res?.status;
          const error: FileBlobError =
            status === 403 ? "forbidden" : status === 404 ? "notFound" : "failed";
          setLoaded({ key, url: null, kind: null, error });
          return;
        }
        const blob = await res.blob();
        const type = blob.type || res.headers.get("Content-Type") || "";
        const kind: FilePreviewKind = type.includes("application/pdf")
          ? "pdf"
          : type.startsWith("image/")
            ? "image"
            : "other";
        if (kind !== "other") objectUrl = URL.createObjectURL(blob);
        setLoaded({ key, url: objectUrl, kind, error: null });
      } catch {
        if (!controller.signal.aborted) setLoaded({ key, url: null, kind: null, error: "failed" });
      }
    })();

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [token, key]);

  if (!token || loaded?.key !== key) return { url: null, kind: null, error: null };
  return { url: loaded.url, kind: loaded.kind, error: loaded.error };
}

/** Thai user-facing message for a failed preview. */
export function fileBlobErrorMessage(error: FileBlobError): string {
  switch (error) {
    case "forbidden":
      return "ไม่มีสิทธิ์เข้าถึงไฟล์นี้";
    case "notFound":
      return "ไม่พบไฟล์ในระบบ";
    default:
      return "โหลดไฟล์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง";
  }
}
