/* eslint-disable @typescript-eslint/no-explicit-any */
export type Row = { id: string; [k: string]: any };
export type Role = "super_admin" | "editor";
export interface CurrentUser {
  id: string;
  email: string;
  username: string;
  role: Role | string;
}
export interface AdminProfile extends Row {
  email: string;
  username: string;
  role: string;
  is_active: boolean;
  created_at: string;
}
export type Toast = { id: number; msg: string; type: "info" | "success" | "error" };
