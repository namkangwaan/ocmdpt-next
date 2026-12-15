export const SOCKET_EVENTS = {
  // Server → Client
  ORDER_CREATED: "order:created",
  STATUS_CHANGED: "order:statusChanged",
  TASK_ASSIGNED: "task:assigned",
  USER_UPDATED: "user:updated",
  PERMISSIONS_UPDATED: "permissions:updated",
  NOTIFICATION_NEW: "notification:new",

  // Client → Server
  JOIN_GROUP: "group:join",
  JOIN_ADMIN: "admin:join",
} as const;

export type SocketEvent = (typeof SOCKET_EVENTS)[keyof typeof SOCKET_EVENTS];
