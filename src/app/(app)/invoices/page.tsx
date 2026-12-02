"use client";
import { useMemo, useState } from "react";
import { Plus, Search, Pencil, Printer, Trash2, InvoiceIcon } from "@/components/icons";
import { sb } from "@/lib/supabase";
import { INV_TABLE } from "@/lib/constants";
import { fmtDate, money } from "@/lib/utils";
import { useApp, useOpeners } from "@/context/AppContext";
import { buildInvoiceHTML } from "@/lib/export/invoice";
import PageHead from "@/components/PageHead";
import { Empty, StatusBadge } from "@/components/ui";

export default function InvoicesPage() {
  const { invoices, loadInvoices, confirm, toast } = useApp();
  const open = useOpeners();
  const [q, setQ] = useState("");
  const [st, setSt] = useState("all");
  const rows = useMemo(() => invoices.filter((i) =>
    (st === "all" || i.status === st) && (!q.trim() || [i.invoice_number, i.client_name].some((v) => String(v || "").toLowerCase().includes(q.toLowerCase())))), [invoices, q, st]);
  const sum = (f: (i: any) => number) => invoices.filter((i) => i.status !== "cancelled").reduce((a, i) => a + f(i), 0);

  function print(inv: any) {
    const w = window.open("", "_blank");
    if (!w) return toast("Please allow pop-ups to print invoices", "error");
    w.document.write(buildInvoiceHTML(inv)); w.document.close();
    w.onload = () => setTimeout(() => w.print(), 600);
  }
  async function del(i: any) {
    if (!(await confirm({ title: "Delete invoice", message: `Delete invoice ${i.invoice_number}?`, okLabel: "Delete" }))) return;
    const { error } = await sb.from(INV_TABLE).delete().eq("id", i.id);
    if (error) return toast("Delete failed: " + error.message, "error");
    toast("Invoice deleted.", "success"); loadInvoices();
  }

  return (
    <>
      <PageHead title="Invoices" sub="Create, track and print client invoices">
        <div className="search"><Search size={15} /><input placeholder="Search number or client" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="sel" value={st} onChange={(e) => setSt(e.target.value)}>
          <option value="all">All statuses</option>{["draft", "sent", "paid", "overdue", "cancelled"].map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
        </select>
        <button className="btn btn-dark" onClick={() => open.invoice(null)}><Plus size={15} />New invoice</button>
      </PageHead>
      <div className="dash-grid-2" style={{ marginTop: 0, marginBottom: 16 }}>
        {[["Total invoiced", sum((i) => Number(i.total_amount) || 0)], ["Collected", sum((i) => Number(i.amount_paid) || 0)], ["Outstanding", sum((i) => Number(i.balance_due) || 0)]].map(([l, v]) => (
          <div className="card" key={l as string}><div className="sub">{l as string}</div><div className="stat-big" style={{ fontSize: "2.2rem", marginTop: 8 }}>{money(v as number, 0)}</div></div>
        ))}
      </div>
      <div className="card table-card">
        {!rows.length ? <Empty icon={<InvoiceIcon size={40} />} title="No invoices" text="Create an invoice to get started." /> : (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>Invoice</th><th>Client</th><th>Date</th><th>Due</th><th>Total</th><th>Balance</th><th>Status</th><th style={{ width: 130 }}>Actions</th></tr></thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i.id}>
                  <td className="tbl-title mono">{i.invoice_number}</td>
                  <td>{i.client_name}<div className="tbl-sub">{i.client_email}</div></td>
                  <td>{fmtDate(i.invoice_date)}</td><td>{fmtDate(i.due_date)}</td>
                  <td className="mono">{money(i.total_amount)}</td><td className="mono">{money(i.balance_due)}</td>
                  <td><StatusBadge s={i.status} /></td>
                  <td><div className="acts">
                    <button className="icon-btn" title="Edit" onClick={() => open.invoice(i.id)}><Pencil size={15} /></button>
                    <button className="icon-btn" title="Print" onClick={() => print(i)}><Printer size={15} /></button>
                    <button className="icon-btn del" title="Delete" onClick={() => del(i)}><Trash2 size={15} /></button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
