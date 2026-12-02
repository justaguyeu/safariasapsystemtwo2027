"use client";
import { useEffect } from "react";
import { UserPlus, KeyRound, Trash2, PowerI, Users as UsersI } from "@/components/icons";
import { sb } from "@/lib/supabase";
import { fmtDate } from "@/lib/utils";
import { useApp, useOpeners } from "@/context/AppContext";
import PageHead from "@/components/PageHead";
import { Empty } from "@/components/ui";
import { callAdminUsers } from "@/components/modals/UserModals";

export default function UsersPage() {
  const { users, setUsers, loadUsers, user, confirm, toast, isAdmin } = useApp();
  const open = useOpeners();
  useEffect(() => { if (isAdmin) loadUsers(); }, [isAdmin, loadUsers]);
  if (!isAdmin) return null;

  async function toggle(id: string, next: boolean) {
    const { error } = await sb.from("admin_profiles").update({ is_active: next }).eq("id", id);
    if (error) return toast("Could not update user: " + error.message, "error");
    setUsers((p) => p.map((u) => (u.id === id ? { ...u, is_active: next } : u)));
    toast(next ? "User activated." : "User deactivated.", "success");
  }
  async function del(id: string, name: string) {
    if (!(await confirm({ title: "Delete user", message: `Delete user "${name}"? This cannot be undone.`, okLabel: "Delete" }))) return;
    try { await callAdminUsers({ action: "delete", id }); setUsers((p) => p.filter((u) => u.id !== id)); toast("User deleted.", "success"); }
    catch (e) { toast((e as Error).message || "Could not delete user.", "error"); }
  }
  return (
    <>
      <PageHead title="Users" sub="Super admins and editors with access to this workspace">
        <button className="btn btn-dark" onClick={open.newUser}><UserPlus size={15} />New user</button>
      </PageHead>
      <div className="card table-card">
        {!users.length ? <Empty icon={<UsersI size={40} />} title="No users" /> : (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Created</th><th style={{ width: 140 }}>Actions</th></tr></thead>
            <tbody>
              {users.map((u) => {
                const me = u.id === user?.id;
                return (
                  <tr key={u.id}>
                    <td><div className="tbl-title">{u.username}{me && <span className="sub"> (you)</span>}</div><div className="tbl-sub">{u.email}</div></td>
                    <td>{u.role === "super_admin" ? "Super admin" : "Editor"}</td>
                    <td><span className={"badge " + (u.is_active ? "b-confirmed" : "b-cancelled")}><i />{u.is_active ? "Active" : "Disabled"}</span></td>
                    <td>{fmtDate(u.created_at)}</td>
                    <td><div className="acts">
                      <button className="icon-btn" title="Reset password" onClick={() => open.resetUser(u.id)}><KeyRound size={15} /></button>
                      {!me && <button className="icon-btn" title={u.is_active ? "Deactivate" : "Activate"} onClick={() => toggle(u.id, !u.is_active)}><PowerI size={15} /></button>}
                      {!me && <button className="icon-btn del" title="Delete" onClick={() => del(u.id, u.username)}><Trash2 size={15} /></button>}
                    </div></td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
