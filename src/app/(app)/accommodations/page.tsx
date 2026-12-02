"use client";
/* eslint-disable @next/next/no-img-element, @typescript-eslint/no-explicit-any */
import { useState } from "react";
import { Plus, Pencil, Trash2, Hotel, MapPin } from "@/components/icons";
import { useApp, useOpeners } from "@/context/AppContext";
import { safeJSON, cn } from "@/lib/utils";
import PageHead from "@/components/PageHead";
import { Empty } from "@/components/ui";

export default function AccommodationsPage() {
  const { accoms, dests, deleteRow, confirm } = useApp();
  const open = useOpeners();
  const [lvl, setLvl] = useState("all");
  const rows = accoms.filter((a) => lvl === "all" || a.level === lvl);
  return (
    <>
      <PageHead title="Stays" sub="Lodges and camps available for day-by-day itineraries">
        <div className="seg">{["all", "budget", "midrange", "luxury"].map((l) => <button key={l} className={cn(lvl === l && "on")} onClick={() => setLvl(l)}>{l === "all" ? "All" : l[0].toUpperCase() + l.slice(1)}</button>)}</div>
        <button className="btn btn-dark" onClick={() => open.accom(null)}><Plus size={15} />New accommodation</button>
      </PageHead>
      {!rows.length ? <div className="card"><Empty icon={<Hotel size={40} />} title="No accommodations" text="Add a lodge or camp." /></div> : (
        <div className="cards">
          {rows.map((a) => {
            const imgs: any[] = safeJSON(a.images, []);
            const img = imgs.find((x) => x.is_primary) || imgs[0];
            const dest = dests.find((d) => d.id === a.destination_id);
            return (
              <div className="pic-card" key={a.id}>
                <div className="pic">{img && <img src={img.url} alt={a.name} />}<div className="ov"><b>{a.name}</b><span>{a.location || dest?.name || ""}</span></div></div>
                <div className="bd">
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span className={cn("lvl", a.level)}>{a.level}</span>
                    <span className="sub"><MapPin size={12} /> {dest?.name || "No destination"}</span>
                  </div>
                  <p>{(a.description || "").slice(0, 110)}{(a.description || "").length > 110 ? "…" : ""}</p>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span className="sub">{imgs.length} photos{a.is_active === false ? " · hidden" : ""}</span>
                    <div className="acts">
                      <button className="icon-btn" onClick={() => open.accom(a.id)} title="Edit"><Pencil size={15} /></button>
                      <button className="icon-btn del" title="Delete" onClick={async () => { if (await confirm({ title: "Delete accommodation", message: `Delete "${a.name}"?`, okLabel: "Delete" })) deleteRow("accom", a.id); }}><Trash2 size={15} /></button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
