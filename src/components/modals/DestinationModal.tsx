"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import { MapPin } from "@/components/icons";
import { sb } from "@/lib/supabase";
import { DEST_TABLE, DEST_BUCKET } from "@/lib/constants";
import { safeJSON, slugify } from "@/lib/utils";
import { useApp } from "@/context/AppContext";
import { DynList, Field, ImageZone, Modal } from "../ui";

export default function DestinationModal({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { dests, setDests, toast } = useApp();
  const ex = id ? dests.find((d) => d.id === id) : null;
  const [f, setF] = useState({
    name: ex?.name || "", slug: ex?.slug || "", country: ex?.country || "Tanzania", region: ex?.region || "",
    description: ex?.description || "", hero_image: ex?.hero_image || "", sort_order: String(ex?.sort_order ?? 0),
    is_active: ex ? ex.is_active !== false : true,
    highlights: safeJSON<string[]>(ex?.highlights, []),
  });
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setF((p) => ({ ...p, [k]: v }));

  async function save() {
    if (!f.name.trim() || !f.slug.trim()) return toast("Name and slug are required", "error");
    const payload = {
      name: f.name.trim(), slug: f.slug.trim(), country: f.country.trim() || "Tanzania", region: f.region.trim(),
      description: f.description.trim(), hero_image: f.hero_image.trim(), sort_order: parseInt(f.sort_order) || 0,
      is_active: f.is_active, highlights: f.highlights.map((h) => h.trim()).filter(Boolean),
    };
    setBusy(true);
    try {
      if (id) {
        const { data, error } = await sb.from(DEST_TABLE).update(payload).eq("id", id).select().single();
        if (error) throw error;
        setDests((p) => p.map((d) => (d.id === id ? data : d)));
        toast("Destination updated!", "success");
      } else {
        const { data, error } = await sb.from(DEST_TABLE).insert(payload).select().single();
        if (error) throw error;
        setDests((p) => [...p, data]);
        toast("Destination created!", "success");
      }
      onClose();
    } catch (e: any) { toast("Save failed: " + e.message, "error"); }
    setBusy(false);
  }
  return (
    <Modal title={id ? "Edit destination" : "New destination"} icon={<MapPin size={18} />} width={700} onClose={onClose}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-dark" disabled={busy} onClick={save}>{busy ? "Saving…" : id ? "Update" : "Save destination"}</button></>}>
      <div className="form-grid">
        <Field label="Name" req><input className="f-input" value={f.name} onChange={(e) => { set("name", e.target.value); if (!id) set("slug", slugify(e.target.value)); }} placeholder="Serengeti National Park" /></Field>
        <Field label="Slug" req><input className="f-input" value={f.slug} onChange={(e) => set("slug", e.target.value)} /></Field>
        <Field label="Country"><input className="f-input" value={f.country} onChange={(e) => set("country", e.target.value)} /></Field>
        <Field label="Region"><input className="f-input" value={f.region} onChange={(e) => set("region", e.target.value)} placeholder="Northern Circuit" /></Field>
        <Field label="Description" full><textarea className="f-textarea" rows={4} value={f.description} onChange={(e) => set("description", e.target.value)} /></Field>
        <Field label="Hero image" full><ImageZone value={f.hero_image} onChange={(v) => set("hero_image", v)} bucket={DEST_BUCKET} pathPfx="destinations/" /></Field>
        <Field label="Sort order"><input className="f-input" type="number" value={f.sort_order} onChange={(e) => set("sort_order", e.target.value)} /></Field>
        <Field label="Visibility">
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: ".85rem", textTransform: "none", letterSpacing: 0 }}>
            <input type="checkbox" checked={f.is_active} onChange={(e) => set("is_active", e.target.checked)} /> Active
          </label>
        </Field>
        <Field label="Highlights" full><DynList items={f.highlights} onChange={(v) => set("highlights", v)} placeholder="Highlight…" addLabel="Add highlight" /></Field>
      </div>
    </Modal>
  );
}
