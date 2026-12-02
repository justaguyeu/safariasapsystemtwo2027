"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp, useOpeners } from "@/context/AppContext";

export default function SearchPalette({ onClose }: { onClose: () => void }) {
  const { itins, dests, accoms, invoices, costs } = useApp();
  const open = useOpeners();
  const router = useRouter();
  const [q, setQ] = useState("");
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    const m = (...v: unknown[]) => v.some((x) => String(x || "").toLowerCase().includes(s));
    const out: { label: string; kind: string; run: () => void }[] = [];
    itins.filter((i) => m(i.title, i.client_name, i.reference_code)).slice(0, 6)
      .forEach((i) => out.push({ label: `${i.title} — ${i.client_name || "no client"}`, kind: "Itinerary", run: () => open.itin(i.id) }));
    invoices.filter((i) => m(i.invoice_number, i.client_name)).slice(0, 4)
      .forEach((i) => out.push({ label: `${i.invoice_number} — ${i.client_name}`, kind: "Invoice", run: () => open.invoice(i.id) }));
    costs.filter((c) => m(c.reference_code, c.title, c.client_name)).slice(0, 4)
      .forEach((c) => out.push({ label: `${c.reference_code || ""} ${c.title}`, kind: "Cost", run: () => open.cost(c.id) }));
    dests.filter((d) => m(d.name, d.region)).slice(0, 4)
      .forEach((d) => out.push({ label: d.name, kind: "Destination", run: () => open.dest(d.id) }));
    accoms.filter((a) => m(a.name, a.location)).slice(0, 4)
      .forEach((a) => out.push({ label: a.name, kind: "Stay", run: () => open.accom(a.id) }));
    return out;
  }, [q, itins, dests, accoms, invoices, costs, open]);

  const pages = [["Home", "/dashboard"], ["Itineraries", "/itineraries"], ["Destinations", "/destinations"], ["Gallery", "/gallery"], ["Stays", "/accommodations"], ["Invoices", "/invoices"], ["Costs", "/costs"]];
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="palette">
        <input autoFocus placeholder="Search itineraries, clients, invoices, stays…" value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Escape") onClose(); if (e.key === "Enter" && results[0]) { onClose(); results[0].run(); } }} />
        <div className="list">
          {!q && pages.map(([l, h]) => <button key={h} onClick={() => { onClose(); router.push(h); }}><span>Go to {l}</span><span className="sub">Page</span></button>)}
          {q && !results.length && <div className="empty">No results</div>}
          {results.map((r, i) => <button key={i} onClick={() => { onClose(); r.run(); }}><span>{r.label}</span><span className="sub">{r.kind}</span></button>)}
        </div>
      </div>
    </div>
  );
}
