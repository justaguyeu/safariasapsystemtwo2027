"use client";
/* eslint-disable @next/next/no-img-element */
import { useMemo, useState } from "react";
import { Plus, Search, Pencil, Pdf, FileType2, Trash2, Luggage } from "@/components/icons";
import { useApp, useOpeners } from "@/context/AppContext";
import { fmtDate } from "@/lib/utils";
import PageHead from "@/components/PageHead";
import { Empty, StatusBadge } from "@/components/ui";

export default function ItinerariesPage() {
  const { itins, deleteRow, confirm, creatorName, isAdmin } = useApp();
  const open = useOpeners();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return itins.filter((i) =>
      (status === "all" || (i.status || "draft") === status) &&
      (!s || [i.title, i.client_name, i.reference_code].some((v) => String(v || "").toLowerCase().includes(s))));
  }, [itins, q, status]);

  return (
    <>
      <PageHead title="Itineraries" sub={`${itins.length} total · build, translate and export client proposals`}>
        <div className="search"><Search size={15} /><input placeholder="Search title, client, reference" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="sel" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">All statuses</option>{["draft", "sent", "confirmed", "archived"].map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
        </select>
        <button className="btn btn-dark" onClick={() => open.itin(null)}><Plus size={15} />New itinerary</button>
      </PageHead>
      <div className="card table-card">
        {!rows.length ? <Empty icon={<Luggage size={40} />} title="No itineraries found" text="Create your first itinerary to get started." /> : (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>Itinerary</th><th>Client</th><th>Dates</th><th>Status</th>{isAdmin && <th>Created by</th>}<th style={{ width: 170 }}>Actions</th></tr></thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i.id}>
                  <td><div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                    {i.hero_image ? <img className="tbl-img" src={i.hero_image} alt="" /> : <div className="tbl-img" />}
                    <div><div className="tbl-title">{i.title}</div><div className="tbl-sub mono">{i.reference_code || "—"} · {i.duration_label || (i.duration_days ? i.duration_days + " days" : "")}</div></div>
                  </div></td>
                  <td>{i.client_name || "—"}<div className="tbl-sub">{i.client_email}</div></td>
                  <td>{fmtDate(i.start_date || i.arrival_date)}<div className="tbl-sub">to {fmtDate(i.end_date)}</div></td>
                  <td><StatusBadge s={i.status} /></td>
                  {isAdmin && <td className="tbl-sub">{creatorName(i.created_by)}</td>}
                  <td><div className="acts">
                    <button className="icon-btn" title="Edit" onClick={() => open.itin(i.id)}><Pencil size={15} /></button>
                    <button className="icon-btn" title="Export PDF" onClick={() => open.exportItin(i, "pdf")}><Pdf size={15} /></button>
                    <button className="icon-btn" title="Export Word" onClick={() => open.exportItin(i, "docx")}><FileType2 size={15} /></button>
                    <button className="icon-btn del" title="Delete" onClick={async () => { if (await confirm({ title: "Delete itinerary", message: `Delete "${i.title}"? This cannot be undone.`, okLabel: "Delete" })) deleteRow("itin", i.id); }}><Trash2 size={15} /></button>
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
