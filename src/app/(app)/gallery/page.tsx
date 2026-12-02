"use client";
/* eslint-disable @next/next/no-img-element, @typescript-eslint/no-explicit-any */
import { useRef, useState } from "react";
import { Gallery, Trash2, Loader2, ViewI, PowerI } from "@/components/icons";
import { sb } from "@/lib/supabase";
import { GAL_TABLE, DEST_BUCKET } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { sleep, uploadSingleImg } from "@/lib/upload";
import { useApp } from "@/context/AppContext";
import PageHead from "@/components/PageHead";
import { Empty, MultiZone } from "@/components/ui";

export default function GalleryPage() {
  const { dests, gallery, setGallery, deleteRow, confirm, toast } = useApp();
  const [dest, setDest] = useState<string>("");
  const [up, setUp] = useState("");
  const busy = useRef(false);
  const current = dest || dests[0]?.id || "";
  const photos = gallery.filter((g) => g.destination_id === current);

  async function upload(files: File[]) {
    if (!current) return toast("Select a destination first", "error");
    if (!files.length || busy.current) return;
    busy.current = true;
    let n = 0;
    for (let i = 0; i < files.length; i++) {
      setUp(`Uploading ${i + 1} of ${files.length}: ${files[i].name}`);
      try {
        const url = await uploadSingleImg(files[i], DEST_BUCKET, "gallery/");
        const { data, error } = await sb.from(GAL_TABLE).insert({
          destination_id: current, url, caption: files[i].name.replace(/\.[^.]+$/, ""), sort_order: photos.length + n, is_active: true,
        }).select().single();
        if (error) throw error;
        setGallery((p) => [...p, data]); n++;
      } catch (e: any) { toast(`Failed: ${files[i].name} — ${e.message}`, "error"); }
      if (i < files.length - 1) await sleep(250);
    }
    busy.current = false; setUp("");
    if (n) toast(`${n} photo(s) uploaded`, "success");
  }

  async function toggle(g: any) {
    const next = g.is_active === false;
    const { error } = await sb.from(GAL_TABLE).update({ is_active: next }).eq("id", g.id);
    if (error) return toast("Update failed: " + error.message, "error");
    setGallery((p) => p.map((x) => (x.id === g.id ? { ...x, is_active: next } : x)));
  }

  return (
    <>
      <PageHead title="Gallery" sub="Destination photos used in PDF and Word mosaics" />
      {!dests.length ? <div className="card"><Empty icon={<Gallery size={40} />} title="Add a destination first" /></div> : (
        <>
          <div className="gal-pills">
            {dests.map((d) => (
              <button key={d.id} className={cn("gal-pill", current === d.id && "on")} onClick={() => setDest(d.id)}>
                {d.name} <span className="mono" style={{ opacity: .6 }}>{gallery.filter((g) => g.destination_id === d.id).length}</span>
              </button>
            ))}
          </div>
          <div className="card" style={{ marginBottom: 16 }}>
            <MultiZone onFiles={upload} disabled={!!up} label="Click or drop photos for this destination" />
            {up && <div className="status-bar up"><Loader2 size={14} className="spin" />{up}</div>}
          </div>
          {!photos.length ? <div className="card"><Empty icon={<Gallery size={40} />} title="No photos yet" text="Upload photos above." /></div> : (
            <div className="gal-grid">
              {photos.map((g) => (
                <div key={g.id} className={cn("gal-item", g.is_active === false && "hid")}>
                  <img src={g.url} alt={g.caption || ""} loading="lazy" />
                  {g.is_active === false && <span className="hidtag">Hidden</span>}
                  <div className="ovl">
                    <button className="icon-btn" title={g.is_active === false ? "Show" : "Hide"} onClick={() => toggle(g)}>{g.is_active === false ? <ViewI size={15} /> : <PowerI size={15} />}</button>
                    <button className="icon-btn del" title="Delete" onClick={async () => { if (await confirm({ title: "Delete photo", message: "Delete this photo?", okLabel: "Delete" })) deleteRow("gal", g.id); }}><Trash2 size={15} /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}
