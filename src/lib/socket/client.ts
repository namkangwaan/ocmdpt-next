"use client";

import { parseWsMessage } from "@/lib/validation/runtime";

// Native WebSocket client — connects to Go backend ws://.../ws

let ws: WebSocket | null = null;
let manualClose = false;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let retryAttempt = 0;

/** 3s, 6s, 12s ... capped at 30s. */
function retryDelayMs(): number {
  return Math.min(3000 * 2 ** retryAttempt++, 30000);
}
type EventHandler = (data: unknown) => void;
const listeners = new Map<string, Set<EventHandler>>();

function getWsUrl(): string {
  const proto = window.location.protocol === "https:" ? "wss" : "ws";
  const apiHost =
    process.env.NEXT_PUBLIC_API_URL?.replace(/^https?/, proto) ??
    `${proto}://${window.location.hostname}:8090`;
  return `${apiHost}/ws`;
}

export function connectSocket(
  tokenOrProvider: string | (() => Promise<string | null>),
  groupId?: string,
) {
  if (
    ws &&
    (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)
  ) {
    return;
  }

  manualClose = false;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  const openWithToken = async () => {
    try {
      const token =
        typeof tokenOrProvider === "function"
          ? await tokenOrProvider()
          : tokenOrProvider;
      if (manualClose) return;
      if (!token) {
        // Ticket request failed (network / expired session): retry with backoff instead of
        // staying disconnected until the page remounts.
        if (!reconnectTimer) {
          reconnectTimer = setTimeout(() => {
            reconnectTimer = null;
            connectSocket(tokenOrProvider, groupId);
          }, retryDelayMs());
        }
        return;
      }
      if (
        ws &&
        (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)
      ) {
        return;
      }

      const url = new URL(getWsUrl());
      url.searchParams.set("ticket", token);
      if (groupId) url.searchParams.set("groupId", groupId);

      const socket = new WebSocket(url.toString());
      ws = socket;
      socket.onopen = () => {
        retryAttempt = 0;
      };

      socket.onmessage = (event) => {
        const parsed = parseWsMessage(event.data);
        if (!parsed) return;
        const handlers = listeners.get(parsed.event);
        handlers?.forEach((fn) => fn(parsed.payload));
      };

      socket.onclose = () => {
        if (ws === socket) ws = null;
        if (!manualClose && document.visibilityState !== "hidden") {
          reconnectTimer = setTimeout(() => {
            reconnectTimer = null;
            connectSocket(tokenOrProvider, groupId);
          }, retryDelayMs());
        }
      };
    } catch {
      // ignore
    }
  };

  void openWithToken();
}

export function disconnectSocket() {
  manualClose = true;
  retryAttempt = 0;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  ws?.close();
  ws = null;
  listeners.clear();
}

export function onEvent(event: string, handler: EventHandler) {
  if (!listeners.has(event)) listeners.set(event, new Set());
  listeners.get(event)!.add(handler);
}

export function offEvent(event: string, handler: EventHandler) {
  listeners.get(event)?.delete(handler);
}
