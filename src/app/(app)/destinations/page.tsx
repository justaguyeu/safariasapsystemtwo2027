"use client";
/* eslint-disable @next/next/no-img-element */
import { Plus, Pencil, Trash2, MapPin } from "@/components/icons";
import { useApp, useOpeners } from "@/context/AppContext";
import PageHead from "@/components/PageHead";
import { Empty } from "@/components/ui";

export default function DestinationsPage() {
  const { dests, gallery, deleteRow, confirm } = useApp();
  const open = useOpeners();
  return (
    <>
      <PageHead title="Destinations" sub="Parks, regions and areas used across itineraries">
        <button className="btn btn-dark" onClick={() => open.dest(null)}><Plus size={15} />New destination</button>
      </PageHead>
      {!dests.length ? <div className="card"><Empty icon={<MapPin size={40} />} title="No destinations yet" text="Add your first destination." /></div> : (
        <div className="cards">
          {dests.map((d) => (
            <div className="pic-card" key={d.id}>
              <div className="pic">{d.hero_image && <img src={d.hero_image} alt={d.name} />}
                <div className="ov"><b>{d.name}</b><span>{[d.region, d.country].filter(Boolean).join(" · ")}</span></div></div>
              <div className="bd">
                <p>{(d.description || "No description yet.").slice(0, 120)}{(d.description || "").length > 120 ? "…" : ""}</p>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span className="sub">{gallery.filter((g) => g.destination_id === d.id).length} photos{d.is_active === false ? " · hidden" : ""}</span>
                  <div className="acts">
                    <button className="icon-btn" title="Edit" onClick={() => open.dest(d.id)}><Pencil size={15} /></button>
                    <button className="icon-btn del" title="Delete" onClick={async () => { if (await confirm({ title: "Delete destination", message: `Delete "${d.name}"?`, okLabel: "Delete" })) deleteRow("dest", d.id); }}><Trash2 size={15} /></button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
