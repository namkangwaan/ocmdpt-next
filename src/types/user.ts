import type { Role } from "./enums";

export type { Role };

export interface CreateUserRequest {
  username: string;
  password: string;
  fullname: string;
  role: Role;
  email: string;
  phone?: string;
  groupId?: string;
}

export interface UpdateUserRequest {
  fullname?: string;
  role?: Role;
  email?: string;
  phone?: string;
  groupId?: string;
  isActive?: boolean;
}

export interface UserListItem {
  id: string;
  username: string;
  fullname: string;
  role: Role;
  groupId: string | null;
  group: { id: string; groupName: string } | null;
  email: string;
  phone: string | null;
  isActive: boolean;
  createdAt: string;
}
