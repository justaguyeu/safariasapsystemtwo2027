"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from "react";
import { FileText, Plus, X } from "@/components/icons";
import { sb } from "@/lib/supabase";
import { INV_TABLE } from "@/lib/constants";
import { money } from "@/lib/utils";
import { useApp } from "@/context/AppContext";
import { Field, Modal } from "../ui";

type Line = { k: number; service: string; description: string; num_pax: string; price_per_person: string; supplement: string };
let kc = 0;
const blank = (d: any = {}): Line => ({
  k: ++kc, service: d.service || "", description: d.description || "",
  num_pax: d.num_pax ? String(d.num_pax) : "", price_per_person: d.price_per_person ? String(d.price_per_person) : "",
  supplement: d.supplement ? String(d.supplement) : "",
});

export async function generateInvNumber(): Promise<string> {
  try {
    const { data, error } = await sb.rpc("generate_invoice_number");
    if (!error && data) return data as string;
  } catch { /* fall through */ }
  const { data } = await sb.from(INV_TABLE).select("invoice_number").order("created_at", { ascending: false }).limit(1);
  if (data && data.length) {
    const last = (data[0] as any).invoice_number || "INV-001000";
    const num = parseInt(String(last).replace("INV-", "")) || 1000;
    return "INV-" + String(num + 1).padStart(6, "0");
  }
  return "INV-001001";
}

export default function InvoiceModal({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { invoices, loadInvoices, toast } = useApp();
  const ex = id ? invoices.find((i) => i.id === id) : null;
  const today = new Date().toISOString().slice(0, 10);
  const due = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const [f, setF] = useState({
    invoice_number: ex?.invoice_number || "", status: ex?.status || "draft",
    invoice_date: ex ? ex.invoice_date || "" : today, due_date: ex ? ex.due_date || "" : due,
    client_name: ex?.client_name || "", client_email: ex?.client_email || "", notes: ex?.notes || "",
    discount: ex?.discount != null ? String(ex.discount) : "", tax: ex?.tax != null ? String(ex.tax) : "",
    amount_paid: ex?.amount_paid != null ? String(ex.amount_paid) : "",
  });
  const [lines, setLines] = useState<Line[]>(() =>
    ex && Array.isArray(ex.line_items) && ex.line_items.length ? ex.line_items.map(blank) : [blank()]);
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    if (!id) generateInvNumber().then((n) => setF((p) => (p.invoice_number ? p : { ...p, invoice_number: n })));
  }, [id]);

  const calc = useMemo(() => {
    const rows = lines.map((l) => (parseFloat(l.num_pax) || 0) * (parseFloat(l.price_per_person) || 0) + (parseFloat(l.supplement) || 0));
    const sub = rows.reduce((a, b) => a + b, 0);
    const total = sub - (parseFloat(f.discount) || 0) + (parseFloat(f.tax) || 0);
    return { rows, sub, total, balance: total - (parseFloat(f.amount_paid) || 0) };
  }, [lines, f.discount, f.tax, f.amount_paid]);

  const setLine = (k: number, key: keyof Line, v: string) => setLines((p) => p.map((l) => (l.k === k ? { ...l, [key]: v } : l)));

  async function save() {
    if (!f.client_name.trim()) return toast("Client name is required.", "error");
    if (!f.invoice_number.trim()) return toast("Invoice number is required.", "error");
    const items = lines.map((l, i) => ({
      service: l.service.trim(), description: l.description.trim(),
      num_pax: parseFloat(l.num_pax) || 0, price_per_person: parseFloat(l.price_per_person) || 0,
      supplement: parseFloat(l.supplement) || 0, total: calc.rows[i],
    }));
    const payload = {
      invoice_number: f.invoice_number.trim(), invoice_date: f.invoice_date || null, due_date: f.due_date || null,
      client_name: f.client_name.trim(), client_email: f.client_email.trim() || null, status: f.status,
      notes: f.notes.trim() || null, line_items: items, subtotal: calc.sub,
      discount: parseFloat(f.discount) || 0, tax: parseFloat(f.tax) || 0, total_amount: calc.total,
      amount_paid: parseFloat(f.amount_paid) || 0, balance_due: calc.balance, currency: "USD",
    };
    setBusy(true);
    const { error } = id
      ? await sb.from(INV_TABLE).update(payload).eq("id", id)
      : await sb.from(INV_TABLE).insert([payload]);
    setBusy(false);
    if (error) return toast("Save failed: " + error.message, "error");
    toast(id ? "Invoice updated." : "Invoice created.", "success");
    await loadInvoices();
    onClose();
  }

  return (
    <Modal title={id ? "Edit invoice" : "New invoice"} icon={<FileText size={18} />} width={900} onClose={onClose}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-dark" disabled={busy} onClick={save}>{busy ? "Saving…" : id ? "Update invoice" : "Save invoice"}</button></>}>
      <div className="form-grid" style={{ gridTemplateColumns: "repeat(4,1fr)" }}>
        <Field label="Invoice #" req><input className="f-input" value={f.invoice_number} onChange={(e) => set("invoice_number", e.target.value)} /></Field>
        <Field label="Status">
          <select className="f-select" value={f.status} onChange={(e) => set("status", e.target.value)}>
            {["draft", "sent", "paid", "overdue", "cancelled"].map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
          </select>
        </Field>
        <Field label="Invoice date"><input className="f-input" type="date" value={f.invoice_date} onChange={(e) => set("invoice_date", e.target.value)} /></Field>
        <Field label="Due date"><input className="f-input" type="date" value={f.due_date} onChange={(e) => set("due_date", e.target.value)} /></Field>
      </div>
      <div className="form-grid">
        <Field label="Client name" req><input className="f-input" value={f.client_name} onChange={(e) => set("client_name", e.target.value)} /></Field>
        <Field label="Client email"><input className="f-input" type="email" value={f.client_email} onChange={(e) => set("client_email", e.target.value)} /></Field>
      </div>
      <div className="sect-title">Line items
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLines((p) => [...p, blank()])}><Plus size={13} />Add line</button>
      </div>
      <div style={{ overflowX: "auto" }}>
        <table className="mini-tbl" style={{ minWidth: 720 }}>
          <thead><tr><th>Service</th><th>Description</th><th style={{ width: 70 }}>Pax</th><th style={{ width: 110 }}>Price / person</th><th style={{ width: 100 }}>Supplement</th><th style={{ width: 100 }}>Total</th><th style={{ width: 34 }} /></tr></thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={l.k}>
                <td><input value={l.service} placeholder="Service name" onChange={(e) => setLine(l.k, "service", e.target.value)} /></td>
                <td><input value={l.description} placeholder="Description" onChange={(e) => setLine(l.k, "description", e.target.value)} /></td>
                <td><input type="number" min="0" value={l.num_pax} style={{ textAlign: "center" }} onChange={(e) => setLine(l.k, "num_pax", e.target.value)} /></td>
                <td><input type="number" min="0" step="0.01" value={l.price_per_person} onChange={(e) => setLine(l.k, "price_per_person", e.target.value)} /></td>
                <td><input type="number" step="0.01" value={l.supplement} onChange={(e) => setLine(l.k, "supplement", e.target.value)} /></td>
                <td className="auto">{money(calc.rows[i])}</td>
                <td><button type="button" className="icon-btn del" onClick={() => setLines((p) => (p.length > 1 ? p.filter((x) => x.k !== l.k) : p))}><X size={13} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="totals">
        <div><span>Subtotal</span><b>{money(calc.sub)}</b></div>
        <div><span>Discount</span><input className="f-input" style={{ width: 110 }} type="number" min="0" step="0.01" value={f.discount} onChange={(e) => set("discount", e.target.value)} /></div>
        <div><span>Tax</span><input className="f-input" style={{ width: 110 }} type="number" min="0" step="0.01" value={f.tax} onChange={(e) => set("tax", e.target.value)} /></div>
        <div className="grand"><span>Total</span><span>{money(calc.total)}</span></div>
        <div><span>Amount paid</span><input className="f-input" style={{ width: 110 }} type="number" min="0" step="0.01" value={f.amount_paid} onChange={(e) => set("amount_paid", e.target.value)} /></div>
        <div><span>Balance due</span><b>{money(calc.balance)}</b></div>
      </div>
      <Field label="Notes / terms"><textarea className="f-textarea" rows={3} value={f.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Shown with booking & payment terms on the printed invoice" /></Field>
    </Modal>
  );
}
