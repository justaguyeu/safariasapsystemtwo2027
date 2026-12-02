"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo, useState } from "react";
import { Plus, Search, Pencil, Printer, Trash2, Calculator } from "@/components/icons";
import { sb } from "@/lib/supabase";
import { COST_TABLE } from "@/lib/constants";
import { fmtDate, money } from "@/lib/utils";
import { useApp, useOpeners } from "@/context/AppContext";
import PageHead from "@/components/PageHead";
import { Empty } from "@/components/ui";

export default function CostsPage() {
  const { costs, loadCosts, confirm, toast } = useApp();
  const open = useOpeners();
  const [q, setQ] = useState("");
  const rows = useMemo(() => costs.filter((c) => !q.trim() || [c.reference_code, c.title, c.client_name].some((v) => String(v || "").toLowerCase().includes(q.toLowerCase()))), [costs, q]);
  async function del(c: any) {
    if (!(await confirm({ title: "Delete cost estimate", message: `Delete "${c.title}"?`, okLabel: "Delete" }))) return;
    const { error } = await sb.from(COST_TABLE).delete().eq("id", c.id);
    if (error) return toast("Delete failed: " + error.message, "error");
    toast("Cost estimate deleted.", "success"); loadCosts();
  }
  return (
    <>
      <PageHead title="Costs" sub="Safari cost calculator with margin and per-person pricing">
        <div className="search"><Search size={15} /><input placeholder="Search reference, title, client" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <button className="btn btn-dark" onClick={() => open.cost(null)}><Plus size={15} />New estimate</button>
      </PageHead>
      <div className="card table-card">
        {!rows.length ? <Empty icon={<Calculator size={40} />} title="No cost estimates" text="Create an estimate to price a safari." /> : (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>Reference</th><th>Title</th><th>Client</th><th>Cost</th><th>Selling price</th><th>Per person</th><th>Created</th><th style={{ width: 130 }}>Actions</th></tr></thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td className="tbl-title mono">{c.reference_code || "—"}</td><td>{c.title}</td><td>{c.client_name || "—"}</td>
                  <td className="mono">{money(c.grand_total)}</td><td className="mono">{money(c.selling_price)}</td><td className="mono">{money(c.cost_per_person)}</td>
                  <td>{fmtDate(c.created_at)}</td>
                  <td><div className="acts">
                    <button className="icon-btn" title="Open" onClick={() => open.cost(c.id)}><Pencil size={15} /></button>
                    <button className="icon-btn" title="Print" onClick={() => open.cost(c.id, true)}><Printer size={15} /></button>
                    <button className="icon-btn del" title="Delete" onClick={() => del(c)}><Trash2 size={15} /></button>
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
