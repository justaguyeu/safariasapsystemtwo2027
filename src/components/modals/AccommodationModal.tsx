"use client";
/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
import { useRef, useState } from "react";
import { Hotel, Star, Trash2, Loader2 } from "@/components/icons";
import { sb } from "@/lib/supabase";
import { ACCOM_TABLE } from "@/lib/constants";
import { safeJSON, slugify } from "@/lib/utils";
import { sleep, uploadSingleImg } from "@/lib/upload";
import { useApp } from "@/context/AppContext";
import type { Row } from "@/lib/types";
import { DynList, Field, Modal, MultiZone } from "../ui";

export default function AccommodationModal({ id, onCreated, onClose }: { id: string | null; onCreated?: (a: Row) => void; onClose: () => void }) {
  const { accoms, dests, setAccoms, toast } = useApp();
  const ex = id ? accoms.find((a) => a.id === id) : null;
  const [f, setF] = useState({
    name: ex?.name || "", slug: ex?.slug || "", destination_id: ex?.destination_id || "", location: ex?.location || "",
    level: ex?.level || "midrange", description: ex?.description || "", sort_order: String(ex?.sort_order ?? 0),
    is_active: ex ? ex.is_active !== false : true, highlights: safeJSON<string[]>(ex?.highlights, []),
  });
  const [images, setImages] = useState<any[]>(() => JSON.parse(JSON.stringify(safeJSON(ex?.images, []))));
  const [busy, setBusy] = useState(false);
  const [up, setUp] = useState("");
  const uploading = useRef(false);
  const set = (k: string, v: any) => setF((p) => ({ ...p, [k]: v }));

  async function upload(files: File[]) {
    if (!files.length) return;
    if (uploading.current) return toast("Please wait for current upload to finish", "info");
    uploading.current = true;
    let done = 0;
    for (let i = 0; i < files.length; i++) {
      setUp(`Uploading ${i + 1} of ${files.length}: ${files[i].name}`);
      try {
        const url = await uploadSingleImg(files[i], "accommodation-images", "accoms/");
        setImages((p) => [...p, { url, caption: files[i].name.replace(/\.[^.]+$/, ""), is_primary: p.length === 0 }]);
        done++;
      } catch (e: any) { toast(`Failed: ${files[i].name} — ${e.message}`, "error"); }
      if (i < files.length - 1) await sleep(250);
    }
    uploading.current = false; setUp("");
    if (done) toast(`${done} photo(s) added`, "success");
  }

  async function save() {
    if (!f.name.trim() || !f.slug.trim()) return toast("Name and slug required", "error");
    const payload = {
      name: f.name.trim(), slug: f.slug.trim(), destination_id: f.destination_id || null, location: f.location.trim(),
      level: f.level, description: f.description.trim(), sort_order: parseInt(f.sort_order) || 0, is_active: f.is_active,
      highlights: f.highlights.map((h) => h.trim()).filter(Boolean), images,
    };
    setBusy(true);
    try {
      if (id) {
        const { data, error } = await sb.from(ACCOM_TABLE).update(payload).eq("id", id).select().single();
        if (error) throw error;
        setAccoms((p) => p.map((a) => (a.id === id ? data : a)));
        toast("Accommodation updated!", "success");
      } else {
        const { data, error } = await sb.from(ACCOM_TABLE).insert(payload).select().single();
        if (error) throw error;
        setAccoms((p) => [...p, data]);
        toast("Accommodation created!", "success");
        onCreated?.(data);
      }
      onClose();
    } catch (e: any) { toast("Save failed: " + e.message, "error"); }
    setBusy(false);
  }

  return (
    <Modal title={id ? "Edit accommodation" : onCreated ? "Add new accommodation for this day" : "New accommodation"} icon={<Hotel size={18} />} width={720} onClose={onClose}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-dark" disabled={busy || !!up} onClick={save}>{busy ? "Saving…" : id ? "Update" : "Save accommodation"}</button></>}>
      <div className="form-grid">
        <Field label="Name" req><input className="f-input" value={f.name} onChange={(e) => { set("name", e.target.value); if (!id) set("slug", slugify(e.target.value)); }} /></Field>
        <Field label="Slug" req><input className="f-input" value={f.slug} onChange={(e) => set("slug", e.target.value)} /></Field>
        <Field label="Destination">
          <select className="f-select" value={f.destination_id} onChange={(e) => set("destination_id", e.target.value)}>
            <option value="">— None —</option>{dests.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </Field>
        <Field label="Location"><input className="f-input" value={f.location} onChange={(e) => set("location", e.target.value)} /></Field>
        <Field label="Level">
          <select className="f-select" value={f.level} onChange={(e) => set("level", e.target.value)}>
            <option value="budget">Budget</option><option value="midrange">Midrange</option><option value="luxury">Luxury</option>
          </select>
        </Field>
        <Field label="Sort order"><input className="f-input" type="number" value={f.sort_order} onChange={(e) => set("sort_order", e.target.value)} /></Field>
        <Field label="Description" full><textarea className="f-textarea" rows={3} value={f.description} onChange={(e) => set("description", e.target.value)} /></Field>
        <Field label="Highlights" full><DynList items={f.highlights} onChange={(v) => set("highlights", v)} placeholder="e.g. Infinity Pool" addLabel="Add highlight" /></Field>
        <Field label="Photos" full hint="The starred photo is the primary image.">
          <MultiZone onFiles={upload} disabled={!!up} label="Click or drop photos" />
          {up && <div className="status-bar up"><Loader2 size={14} className="spin" />{up}</div>}
          <div className="thumbs">
            {images.map((im, i) => (
              <div key={i} className={"thumb" + (im.is_primary ? " primary" : "")}>
                <img src={im.url} alt={im.caption || ""} />
                <div className="tb">
                  <button type="button" title="Set primary" onClick={() => setImages((p) => p.map((x, j) => ({ ...x, is_primary: j === i })))}><Star size={12} /></button>
                  <button type="button" title="Remove" onClick={() => setImages((p) => p.filter((_, j) => j !== i))}><Trash2 size={12} /></button>
                </div>
              </div>
            ))}
          </div>
        </Field>
        <Field label="Visibility">
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: ".85rem", textTransform: "none", letterSpacing: 0 }}>
            <input type="checkbox" checked={f.is_active} onChange={(e) => set("is_active", e.target.checked)} /> Active
          </label>
        </Field>
      </div>
    </Modal>
  );
}
