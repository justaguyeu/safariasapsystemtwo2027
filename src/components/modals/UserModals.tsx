"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import { KeyRound, UserPlus, Loader2 } from "@/components/icons";
import { sb } from "@/lib/supabase";
import { useApp } from "@/context/AppContext";
import { Alert, Field, Modal } from "../ui";

/** Calls the admin-users Edge Function (holds the service_role key). */
export async function callAdminUsers(payload: Record<string, unknown>) {
  const { data, error } = await sb.functions.invoke("admin-users", { body: payload });
  if (error) {
    let msg = error.message || "Request failed.";
    try {
      const res = (error as any).context;
      if (res && typeof res.text === "function") {
        const txt = await res.text();
        if (txt) {
          try { const j = JSON.parse(txt); if (j?.error) msg = j.error; } catch { msg = txt; }
        }
      }
    } catch { /* ignore */ }
    throw new Error(msg);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

function useForm() {
  const [a, setA] = useState<{ t: "error" | "success"; m: string } | null>(null);
  const [busy, setBusy] = useState(false);
  return { a, setA, busy, setBusy };
}

export function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const [pw, setPw] = useState(""); const [c, setC] = useState("");
  const f = useForm();
  async function save() {
    if (pw.length < 6) return f.setA({ t: "error", m: "Password must be at least 6 characters." });
    if (pw !== c) return f.setA({ t: "error", m: "Passwords do not match." });
    f.setBusy(true);
    const { error } = await sb.auth.updateUser({ password: pw });
    f.setBusy(false);
    if (error) return f.setA({ t: "error", m: error.message || "Could not update password." });
    f.setA({ t: "success", m: "Password updated successfully." });
    setTimeout(onClose, 1200);
  }
  return (
    <Modal title="Change password" icon={<KeyRound size={18} />} width={460} onClose={onClose}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-dark" disabled={f.busy} onClick={save}>{f.busy && <Loader2 size={14} className="spin" />}Update password</button></>}>
      {f.a && <Alert kind={f.a.t}>{f.a.m}</Alert>}
      <Field label="New password"><input className="f-input" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></Field>
      <Field label="Confirm new password"><input className="f-input" type="password" value={c} onChange={(e) => setC(e.target.value)} autoComplete="new-password" /></Field>
    </Modal>
  );
}

export function NewUserModal({ onClose }: { onClose: () => void }) {
  const { loadUsers } = useApp();
  const [username, setUsername] = useState(""); const [email, setEmail] = useState("");
  const [password, setPassword] = useState(""); const [role, setRole] = useState("editor");
  const f = useForm();
  async function save() {
    if (!username.trim() || !email.trim() || !password) return f.setA({ t: "error", m: "Username, email and password are all required." });
    if (password.length < 6) return f.setA({ t: "error", m: "Password must be at least 6 characters." });
    f.setBusy(true);
    try {
      await callAdminUsers({ action: "create", username: username.trim(), email: email.trim(), password, role });
      f.setA({ t: "success", m: "User created successfully." });
      await loadUsers();
      setTimeout(onClose, 900);
    } catch (e) { f.setA({ t: "error", m: (e as Error).message || "Could not create user." }); }
    f.setBusy(false);
  }
  return (
    <Modal title="New user" icon={<UserPlus size={18} />} width={480} onClose={onClose}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-dark" disabled={f.busy} onClick={save}>{f.busy && <Loader2 size={14} className="spin" />}Create user</button></>}>
      {f.a && <Alert kind={f.a.t}>{f.a.m}</Alert>}
      <Field label="Username" req><input className="f-input" value={username} onChange={(e) => setUsername(e.target.value)} /></Field>
      <Field label="Email" req><input className="f-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      <Field label="Password" req hint="At least 6 characters."><input className="f-input" type="text" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
      <Field label="Role" hint="Editors only see the records they created and cannot open Users.">
        <select className="f-select" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="editor">Editor</option><option value="super_admin">Super Admin</option>
        </select>
      </Field>
    </Modal>
  );
}

export function ResetUserModal({ id, onClose }: { id: string; onClose: () => void }) {
  const { users } = useApp();
  const u = users.find((x) => x.id === id);
  const [password, setPassword] = useState("");
  const f = useForm();
  async function save() {
    if (password.length < 6) return f.setA({ t: "error", m: "Password must be at least 6 characters." });
    f.setBusy(true);
    try {
      await callAdminUsers({ action: "reset_password", id, password });
      f.setA({ t: "success", m: "Password updated." });
      setTimeout(onClose, 900);
    } catch (e) { f.setA({ t: "error", m: (e as Error).message || "Could not reset password." }); }
    f.setBusy(false);
  }
  return (
    <Modal title="Reset password" icon={<KeyRound size={18} />} width={460} onClose={onClose}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-dark" disabled={f.busy} onClick={save}>{f.busy && <Loader2 size={14} className="spin" />}Save password</button></>}>
      {f.a && <Alert kind={f.a.t}>{f.a.m}</Alert>}
      <p style={{ marginTop: 0 }} className="sub">Setting a new password for <b>{u?.username || u?.email}</b>.</p>
      <Field label="New password"><input className="f-input" type="text" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
    </Modal>
  );
}
