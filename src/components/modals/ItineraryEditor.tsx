"use client";
/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Plus, X, Check, Safari, Route, Luggage, Dollar, Mail, Pdf, FileType2, ArrowRight, ImageI, Checklist,
} from "@/components/icons";
import { sb } from "@/lib/supabase";
import { ITIN_TABLE, IMG_BUCKET } from "@/lib/constants";
import { cn, formatPrice, genRef, safeJSON } from "@/lib/utils";
import { uploadSingleImg } from "@/lib/upload";
import { useApp, useOpeners } from "@/context/AppContext";
import type { Row } from "@/lib/types";
import { DynList, Field, ImageZone, Modal, Tabs } from "../ui";

let kc = 0;
type Day = {
  k: number; title: string; location: string; destination_id: string; route: string; description: string;
  activities: string; accommodation_id: string; accommodation_name: string; meal_plan: string; driving_hours: string;
  gallery_photos: string[]; accommodation_images: string[]; galDest: string;
};
const newDay = (d: any = {}): Day => ({
  k: ++kc, title: d.title || "", location: d.location || "", destination_id: d.destination_id || "",
  route: d.route || "", description: d.description || "", activities: (d.activities || []).join(", "),
  accommodation_id: d.accommodation_id || "", accommodation_name: d.accommodation_name || "",
  meal_plan: d.meal_plan || "", driving_hours: d.driving_hours ? String(d.driving_hours) : "",
  gallery_photos: safeJSON(d.gallery_photos, []), accommodation_images: safeJSON(d.accommodation_images, []),
  galDest: d.destination_id || "",
});

const STYLES = [
  { id: "classic", name: "Classic", desc: "Dark header, clean layout" },
  { id: "minimal", name: "Minimal", desc: "Clean white, accent strip" },
  { id: "bold", name: "Bold", desc: "High-contrast, large type" },
];
const DEFAULT_PRICING = ["Single (1 person)", "Double (2 persons)", "Triple (3 persons)"];

export default function ItineraryEditor({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { itins, dests, accoms, gallery, setItins, toast } = useApp();
  const open = useOpeners();
  const ex = id ? itins.find((i) => i.id === id) : null;
  const wl0 = safeJSON<any>(ex?.welcome_letter, {});

  const [editingId, setEditingId] = useState<string | null>(id);
  const [tab, setTab] = useState(0);
  const [f, setF] = useState(() => ({
    title: ex?.title || "", slug: ex?.slug || "", reference_code: ex?.reference_code || (id ? "" : genRef()),
    client_name: ex?.client_name || "", client_email: ex?.client_email || "",
    duration_days: ex?.duration_days ? String(ex.duration_days) : "", duration_label: ex?.duration_label || "",
    group_size: ex?.group_size ? String(ex.group_size) : "", arrival_date: ex?.arrival_date || "",
    start_date: ex?.start_date || "", end_date: ex?.end_date || "", status: ex?.status || "draft",
    hero_image: ex?.hero_image || "", overview: ex?.overview || "", notes: ex?.notes || "",
    route_summary: ex?.route_summary || "", pdf_style: ex?.pdf_style || "classic",
    price_currency: ex?.price_currency || "USD", single_supplement: ex?.single_supplement ? String(ex.single_supplement) : "",
    pricing_notes: ex?.pricing_notes || "",
    wl_greeting: wl0.greeting || "", wl_body: wl0.body || "", wl_closing: wl0.closing || "",
    wl_signature: wl0.signature || "", wl_date_line: wl0.date_line || "", wl_hero_image: wl0.hero_image || "",
  }));
  const [highlights, setHighlights] = useState<string[]>(safeJSON(ex?.highlights, []));
  const [incl, setIncl] = useState<string[]>(safeJSON(ex?.inclusions, []));
  const [excl, setExcl] = useState<string[]>(safeJSON(ex?.exclusions, []));
  const [stops, setStops] = useState<{ k: number; destination_id: string; label: string }[]>(() =>
    safeJSON<any[]>(ex?.route_stops, []).map((s) => ({ k: ++kc, destination_id: s.destination_id || (typeof s === "string" ? s : ""), label: s.label || "" })));
  const [days, setDays] = useState<Day[]>(() => safeJSON<any[]>(ex?.days, []).map(newDay));
  const [pricing, setPricing] = useState<{ k: number; package: string; pax: string; price: string }[]>(() => {
    const p = safeJSON<any[]>(ex?.pricing_table, []);
    return p.length
      ? p.map((r) => ({ k: ++kc, package: r.package || "", pax: r.pax ? String(r.pax) : "", price: r.price_per_person ? String(r.price_per_person) : "" }))
      : DEFAULT_PRICING.map((l, i) => ({ k: ++kc, package: l, pax: String(i + 1), price: "" }));
  });
  const [sur, setSur] = useState<{ k: number; label: string; amount: string }[]>(() =>
    safeJSON<any[]>(ex?.surcharges, []).map((s) => ({ k: ++kc, label: s.label || "", amount: s.amount ? String(s.amount) : "" })));
  const [logos, setLogos] = useState<{ url: string; name: string }[]>(safeJSON(ex?.company_logos, []));
  const [busy, setBusy] = useState(false);
  const [autoMsg, setAutoMsg] = useState("");
  const dirty = useRef(false);
  const timer = useRef<any>(null);
  const set = (k: string, v: string) => { dirty.current = true; setF((p) => ({ ...p, [k]: v })); };
  const mark = <T,>(fn: (v: T) => void) => (v: T) => { dirty.current = true; fn(v); };

  const payload = useCallback(() => {
    const rows = pricing.map((r) => ({
      package: r.package.trim(), pax: parseInt(r.pax) || 0, price_per_person: parseFloat(r.price) || 0,
      total: (parseInt(r.pax) || 0) * (parseFloat(r.price) || 0),
    })).filter((r) => r.package || r.pax);
    const total = rows.reduce((a, r) => a + r.total, 0);
    return {
      title: f.title.trim(), slug: f.slug.trim() || f.title.trim().toLowerCase().replace(/\s+/g, "-"),
      reference_code: f.reference_code.trim(), client_name: f.client_name.trim(), client_email: f.client_email.trim(),
      duration_days: parseInt(f.duration_days) || 1, duration_label: f.duration_label.trim(),
      group_size: parseInt(f.group_size) || null, arrival_date: f.arrival_date || null, start_date: f.start_date || null,
      end_date: f.end_date || null, hero_image: f.hero_image.trim(), overview: f.overview.trim(), notes: f.notes.trim(),
      route_summary: f.route_summary.trim(), total_price: total || null, price_currency: f.price_currency || "USD",
      price_per: "group", status: f.status || "draft", pdf_style: f.pdf_style || "classic",
      highlights: highlights.map((h) => h.trim()).filter(Boolean),
      inclusions: incl.map((h) => h.trim()).filter(Boolean), exclusions: excl.map((h) => h.trim()).filter(Boolean),
      route_stops: stops.map((s) => ({
        destination_id: s.destination_id, label: s.label.trim(),
        name: dests.find((d) => d.id === s.destination_id)?.name || s.label.trim(),
      })).filter((s) => s.destination_id || s.label),
      days: days.map((d, i) => ({
        day: i + 1, title: d.title.trim(), location: d.location.trim(), destination_id: d.destination_id || null,
        route: d.route.trim(), description: d.description.trim(),
        activities: d.activities.split(",").map((a) => a.trim()).filter(Boolean),
        accommodation_id: d.accommodation_id || null, accommodation_name: d.accommodation_name.trim(),
        meal_plan: d.meal_plan.trim(), driving_hours: parseFloat(d.driving_hours) || null,
        gallery_photos: d.gallery_photos, accommodation_images: d.accommodation_images,
      })),
      pricing_table: rows, single_supplement: parseFloat(f.single_supplement) || null,
      surcharges: sur.map((s) => ({ label: s.label.trim(), amount: parseFloat(s.amount) || 0 })).filter((s) => s.label),
      pricing_notes: f.pricing_notes.trim(), company_logos: logos,
      welcome_letter: {
        greeting: f.wl_greeting.trim(), body: f.wl_body.trim(), closing: f.wl_closing.trim(),
        signature: f.wl_signature.trim(), date_line: f.wl_date_line.trim(), hero_image: f.wl_hero_image.trim(),
      },
    };
  }, [f, highlights, incl, excl, stops, days, pricing, sur, logos, dests]);

  const persist = useCallback(async (silent: boolean): Promise<Row | null> => {
    const p = payload();
    if (!p.title) { if (!silent) { toast("Title is required", "error"); setTab(0); } return null; }
    if (silent && !editingId) return null;
    if (editingId) {
      const { data, error } = await sb.from(ITIN_TABLE).update(p).eq("id", editingId).select().single();
      if (error) throw error;
      setItins((l) => l.map((x) => (x.id === editingId ? data : x)));
      if (!silent) toast("Itinerary updated!", "success");
      return data;
    }
    const { data, error } = await sb.from(ITIN_TABLE).insert(p).select().single();
    if (error) throw error;
    setItins((l) => [data, ...l]);
    setEditingId(data.id);
    toast("Itinerary created!", "success");
    return data;
  }, [payload, editingId, setItins, toast]);

  // debounced auto-save for already-saved itineraries
  useEffect(() => {
    if (!dirty.current || !editingId) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      setAutoMsg("Saving…");
      try { await persist(true); setAutoMsg("Saved"); setTimeout(() => setAutoMsg(""), 2000); } catch { setAutoMsg(""); }
      dirty.current = false;
    }, 900);
    return () => clearTimeout(timer.current);
  }, [f, highlights, incl, excl, stops, days, pricing, sur, logos, editingId, persist]);

  async function save(exportAs?: "pdf" | "docx") {
    setBusy(true);
    try {
      clearTimeout(timer.current);
      const saved = await persist(false);
      dirty.current = false;
      if (saved) {
        if (exportAs) { onClose(); open.exportItin(saved, exportAs); } else onClose();
      }
    } catch (e: any) { toast("Save failed: " + e.message, "error"); }
    setBusy(false);
  }

  const pr = useMemo(() => pricing.map((r) => (parseFloat(r.pax) || 0) * (parseFloat(r.price) || 0)), [pricing]);
  const setDay = (k: number, patch: Partial<Day>) => { dirty.current = true; setDays((p) => p.map((d) => (d.k === k ? { ...d, ...patch } : d))); };

  async function addLogos(files: FileList | null) {
    if (!files) return;
    for (const file of [...files]) {
      try {
        const url = await uploadSingleImg(file, IMG_BUCKET, "logos/");
        dirty.current = true;
        setLogos((p) => [...p, { url, name: file.name.replace(/\.[^.]+$/, "") }]);
      } catch (e: any) { toast("Logo upload failed: " + e.message, "error"); }
    }
  }

  const tabs = [
    { label: "Details", icon: <Safari size={15} /> }, { label: "Route & days", icon: <Route size={15} /> },
    { label: "Inclusions", icon: <Checklist size={15} /> }, { label: "Pricing", icon: <Dollar size={15} /> },
    { label: "Welcome letter", icon: <Mail size={15} /> }, { label: "Style & branding", icon: <ImageI size={15} /> },
  ];

  return (
    <Modal title={editingId ? "Edit itinerary" : "New itinerary"} icon={<Luggage size={19} />} width={1000} onClose={onClose}
      tabs={<Tabs items={tabs} value={tab} onChange={setTab} />}
      footer={<>
        <span className="sub" style={{ marginRight: "auto" }}>{autoMsg}</span>
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-ghost" disabled={busy} onClick={() => save("docx")}><FileType2 size={15} />Save & Word</button>
        <button className="btn btn-ghost" disabled={busy} onClick={() => save("pdf")}><Pdf size={15} />Save & PDF</button>
        <button className="btn btn-dark" disabled={busy} onClick={() => save()}>{busy ? "Saving…" : editingId ? "Update" : "Save draft"}</button>
      </>}>

      {tab === 0 && (
        <div className="form-grid">
          <Field label="Title" req><input className="f-input" value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="7-Day Ruaha Safari" /></Field>
          <Field label="Reference"><input className="f-input" value={f.reference_code} onChange={(e) => set("reference_code", e.target.value)} /></Field>
          <Field label="Client name"><input className="f-input" value={f.client_name} onChange={(e) => set("client_name", e.target.value)} /></Field>
          <Field label="Client email"><input className="f-input" type="email" value={f.client_email} onChange={(e) => set("client_email", e.target.value)} /></Field>
          <Field label="Duration (days)">
            <input className="f-input" type="number" min="1" value={f.duration_days}
              onChange={(e) => { const d = parseInt(e.target.value) || 0; set("duration_days", e.target.value); if (d > 0) set("duration_label", `${d} Days / ${d - 1} Nights`); }} />
          </Field>
          <Field label="Duration label"><input className="f-input" value={f.duration_label} onChange={(e) => set("duration_label", e.target.value)} /></Field>
          <Field label="Group size"><input className="f-input" type="number" min="1" value={f.group_size} onChange={(e) => set("group_size", e.target.value)} /></Field>
          <Field label="Status">
            <select className="f-select" value={f.status} onChange={(e) => set("status", e.target.value)}>
              {["draft", "sent", "confirmed", "archived"].map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
            </select>
          </Field>
          <Field label="Arrival date"><input className="f-input" type="date" value={f.arrival_date} onChange={(e) => set("arrival_date", e.target.value)} /></Field>
          <Field label="Safari start"><input className="f-input" type="date" value={f.start_date} onChange={(e) => set("start_date", e.target.value)} /></Field>
          <Field label="Safari end"><input className="f-input" type="date" value={f.end_date} onChange={(e) => set("end_date", e.target.value)} /></Field>
          <Field label="Slug"><input className="f-input" value={f.slug} onChange={(e) => set("slug", e.target.value)} placeholder="auto-generated from title" /></Field>
          <Field label="Hero image" full><ImageZone value={f.hero_image} onChange={(v) => set("hero_image", v)} bucket={IMG_BUCKET} pathPfx="heroes/" /></Field>
          <Field label="Overview" full><textarea className="f-textarea" rows={4} value={f.overview} onChange={(e) => set("overview", e.target.value)} /></Field>
          <Field label="Highlights" full><DynList items={highlights} onChange={mark(setHighlights)} placeholder="Highlight…" addLabel="Add highlight" /></Field>
          <Field label="Internal notes" full><textarea className="f-textarea" rows={2} value={f.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
        </div>
      )}

      {tab === 1 && (
        <div>
          <Field label="Route summary"><input className="f-input" value={f.route_summary} onChange={(e) => set("route_summary", e.target.value)} placeholder="Arusha → Tarangire → Serengeti → Ngorongoro" /></Field>
          <div className="sect-title">Route stops
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { dirty.current = true; setStops((p) => [...p, { k: ++kc, destination_id: "", label: "" }]); }}><Plus size={13} />Add stop</button>
          </div>
          {stops.map((s, i) => (
            <div className="dyn-item" key={s.k}>
              <span style={{ width: 24, display: "grid", placeItems: "center", color: "var(--muted)" }}>{i > 0 ? <ArrowRight size={14} /> : null}</span>
              <select className="f-select" value={s.destination_id} onChange={(e) => { dirty.current = true; setStops((p) => p.map((x) => (x.k === s.k ? { ...x, destination_id: e.target.value } : x))); }}>
                <option value="">Select area / destination</option>{dests.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <input className="f-input" style={{ width: 190 }} placeholder="Custom label (optional)" value={s.label}
                onChange={(e) => { dirty.current = true; setStops((p) => p.map((x) => (x.k === s.k ? { ...x, label: e.target.value } : x))); }} />
              <button type="button" className="icon-btn del" onClick={() => { dirty.current = true; setStops((p) => p.filter((x) => x.k !== s.k)); }}><X size={13} /></button>
            </div>
          ))}

          <div className="sect-title" style={{ marginTop: 22 }}>Day-by-day
            <button type="button" className="btn btn-orange btn-sm" onClick={() => { dirty.current = true; setDays((p) => [...p, newDay()]); }}><Plus size={13} />Add day</button>
          </div>
          {!days.length && <p className="sub">No days yet. Add the first day to start building the itinerary.</p>}
          {days.map((d, i) => {
            const ac = accoms.find((a) => a.id === d.accommodation_id);
            const acImgs: any[] = safeJSON(ac?.images, []);
            const photos = gallery.filter((g) => g.is_active !== false && (!d.galDest || g.destination_id === d.galDest));
            const toggle = (key: "gallery_photos" | "accommodation_images", v: string) =>
              setDay(d.k, { [key]: d[key].includes(v) ? d[key].filter((x) => x !== v) : [...d[key], v] } as any);
            return (
              <div className="day-card" key={d.k}>
                <div className="day-hdr">
                  <span className="day-num">{i + 1}</span><b style={{ flex: 1, fontSize: ".85rem" }}>Day {i + 1}{d.title ? ` — ${d.title}` : ""}</b>
                  <button type="button" className="icon-btn del" onClick={() => { dirty.current = true; setDays((p) => p.filter((x) => x.k !== d.k)); }}><X size={13} /></button>
                </div>
                <div className="day-body">
                  <div className="form-grid">
                    <Field label="Day title"><input className="f-input" value={d.title} onChange={(e) => setDay(d.k, { title: e.target.value })} placeholder="Arusha to Tarangire" /></Field>
                    <Field label="Location / area">
                      <select className="f-select" value={d.destination_id}
                        onChange={(e) => { const dd = dests.find((x) => x.id === e.target.value); setDay(d.k, { destination_id: e.target.value, galDest: e.target.value || d.galDest, location: dd ? dd.name : d.location }); }}>
                        <option value="">Select destination</option>{dests.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                      </select>
                      <input className="f-input" style={{ marginTop: 6 }} value={d.location} onChange={(e) => setDay(d.k, { location: e.target.value })} placeholder="Or type a custom location" />
                    </Field>
                    <Field label="Route"><input className="f-input" value={d.route} onChange={(e) => setDay(d.k, { route: e.target.value })} placeholder="Arusha to Tarangire" /></Field>
                    <Field label="Driving hours"><input className="f-input" type="number" step="0.5" min="0" value={d.driving_hours} onChange={(e) => setDay(d.k, { driving_hours: e.target.value })} /></Field>
                    <Field label="Description" full><textarea className="f-textarea" rows={3} value={d.description} onChange={(e) => setDay(d.k, { description: e.target.value })} /></Field>
                    <Field label="Activities (comma-separated)"><input className="f-input" value={d.activities} onChange={(e) => setDay(d.k, { activities: e.target.value })} /></Field>
                    <Field label="Meal plan"><input className="f-input" value={d.meal_plan} onChange={(e) => setDay(d.k, { meal_plan: e.target.value })} placeholder="Full board" /></Field>
                    <Field label="Accommodation" full hint="Pick an existing property, or add a new one without leaving the itinerary.">
                      <select className="f-select" value={d.accommodation_id || (d.accommodation_name && !ac ? "__orphan__" : "")}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v === "__new__") { open.accom(null, (a) => setDay(d.k, { accommodation_id: a.id, accommodation_name: a.name, accommodation_images: [] })); return; }
                          const a = accoms.find((x) => x.id === v);
                          if (v === "__orphan__") return;
                          setDay(d.k, { accommodation_id: a?.id || "", accommodation_name: a?.name || "", accommodation_images: [] });
                        }}>
                        <option value="">None</option>
                        {!d.accommodation_id && d.accommodation_name && !ac && <option value="__orphan__">{d.accommodation_name}</option>}
                        {accoms.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                        <option value="__new__">+ Add new accommodation…</option>
                      </select>
                    </Field>
                    <Field label="Destination gallery photos for the PDF" full hint="Click photos to include them in the PDF mosaic.">
                      <select className="f-select" style={{ maxWidth: 280, marginBottom: 8 }} value={d.galDest} onChange={(e) => setDay(d.k, { galDest: e.target.value })}>
                        <option value="">All destinations</option>{dests.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                      </select>
                      {!photos.length ? <p className="sub">No photos found. Upload photos in Gallery first.</p> : (
                        <div className="thumbs">
                          {photos.map((p) => (
                            <button type="button" key={p.id} className={cn("thumb", d.gallery_photos.includes(p.id) && "sel")} onClick={() => toggle("gallery_photos", p.id)} style={{ padding: 0 }}>
                              <img src={p.url} alt={p.caption || ""} />{d.gallery_photos.includes(p.id) && <span className="chk"><Check size={12} /></span>}
                            </button>
                          ))}
                        </div>
                      )}
                    </Field>
                    <Field label="Accommodation images for the PDF" full>
                      {!acImgs.length ? <p className="sub">{ac ? "No images uploaded for this accommodation." : "Select an accommodation to choose its images."}</p> : (
                        <div className="thumbs">
                          {acImgs.map((im) => (
                            <button type="button" key={im.url} className={cn("thumb", d.accommodation_images.includes(im.url) && "sel")} onClick={() => toggle("accommodation_images", im.url)} style={{ padding: 0 }}>
                              <img src={im.url} alt={im.caption || ""} />{d.accommodation_images.includes(im.url) && <span className="chk"><Check size={12} /></span>}
                            </button>
                          ))}
                        </div>
                      )}
                    </Field>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 2 && (
        <div className="form-grid">
          <Field label="Included in the price" full><DynList items={incl} onChange={mark(setIncl)} placeholder="Included item…" addLabel="Add inclusion" /></Field>
          <Field label="Not included" full><DynList items={excl} onChange={mark(setExcl)} placeholder="Excluded item…" addLabel="Add exclusion" /></Field>
        </div>
      )}

      {tab === 3 && (
        <div>
          <div className="form-grid">
            <Field label="Currency">
              <select className="f-select" value={f.price_currency} onChange={(e) => set("price_currency", e.target.value)}>
                {["USD", "EUR", "GBP", "TZS"].map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label={`Single supplement (${f.price_currency})`}><input className="f-input" type="number" min="0" step="0.01" value={f.single_supplement} onChange={(e) => set("single_supplement", e.target.value)} /></Field>
          </div>
          <div className="sect-title">Package pricing
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { dirty.current = true; setPricing((p) => [...p, { k: ++kc, package: "", pax: "", price: "" }]); }}><Plus size={13} />Add row</button>
          </div>
          <table className="mini-tbl">
            <thead><tr><th>Package</th><th style={{ width: 80 }}>Pax</th><th style={{ width: 140 }}>Price / person</th><th style={{ width: 140 }}>Total</th><th style={{ width: 34 }} /></tr></thead>
            <tbody>
              {pricing.map((r, i) => (
                <tr key={r.k}>
                  <td><input value={r.package} onChange={(e) => { dirty.current = true; setPricing((p) => p.map((x) => (x.k === r.k ? { ...x, package: e.target.value } : x))); }} /></td>
                  <td><input type="number" min="1" value={r.pax} onChange={(e) => { dirty.current = true; setPricing((p) => p.map((x) => (x.k === r.k ? { ...x, pax: e.target.value } : x))); }} /></td>
                  <td><input type="number" min="0" step="0.01" value={r.price} onChange={(e) => { dirty.current = true; setPricing((p) => p.map((x) => (x.k === r.k ? { ...x, price: e.target.value } : x))); }} /></td>
                  <td className="auto">{pr[i] ? formatPrice(pr[i], f.price_currency) : "Auto-calculated"}</td>
                  <td><button type="button" className="icon-btn del" onClick={() => { dirty.current = true; setPricing((p) => p.filter((x) => x.k !== r.k)); }}><X size={13} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="sect-title" style={{ marginTop: 20 }}>Seasonal surcharges
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { dirty.current = true; setSur((p) => [...p, { k: ++kc, label: "", amount: "" }]); }}><Plus size={13} />Add surcharge</button>
          </div>
          {sur.map((s) => (
            <div className="dyn-item" key={s.k}>
              <input className="f-input" style={{ flex: 2 }} placeholder="Surcharge label" value={s.label} onChange={(e) => { dirty.current = true; setSur((p) => p.map((x) => (x.k === s.k ? { ...x, label: e.target.value } : x))); }} />
              <input className="f-input" style={{ width: 130 }} type="number" min="0" step="0.01" placeholder="Amount" value={s.amount} onChange={(e) => { dirty.current = true; setSur((p) => p.map((x) => (x.k === s.k ? { ...x, amount: e.target.value } : x))); }} />
              <button type="button" className="icon-btn del" onClick={() => { dirty.current = true; setSur((p) => p.filter((x) => x.k !== s.k)); }}><X size={13} /></button>
            </div>
          ))}
          <Field label="Pricing notes"><textarea className="f-textarea" rows={3} value={f.pricing_notes} onChange={(e) => set("pricing_notes", e.target.value)} /></Field>
        </div>
      )}

      {tab === 4 && (
        <div className="form-grid">
          <Field label="Date line"><input className="f-input" value={f.wl_date_line} onChange={(e) => set("wl_date_line", e.target.value)} placeholder="Arusha, 12 March 2027" /></Field>
          <Field label="Greeting"><input className="f-input" value={f.wl_greeting} onChange={(e) => set("wl_greeting", e.target.value)} placeholder="Dear Mr. and Mrs. Smith," /></Field>
          <Field label="Letter body" full><textarea className="f-textarea" rows={7} value={f.wl_body} onChange={(e) => set("wl_body", e.target.value)} /></Field>
          <Field label="Closing"><input className="f-input" value={f.wl_closing} onChange={(e) => set("wl_closing", e.target.value)} placeholder="Warm regards," /></Field>
          <Field label="Signature"><input className="f-input" value={f.wl_signature} onChange={(e) => set("wl_signature", e.target.value)} /></Field>
          <Field label="Welcome image" full><ImageZone value={f.wl_hero_image} onChange={(v) => set("wl_hero_image", v)} bucket={IMG_BUCKET} pathPfx="welcome/" /></Field>
        </div>
      )}

      {tab === 5 && (
        <div>
          <div className="sect-title">PDF style</div>
          <div className="pdf-cards">
            {STYLES.map((s) => (
              <button type="button" key={s.id} className={cn("pdf-card", f.pdf_style === s.id && "on")} onClick={() => set("pdf_style", s.id)}>
                <b>{s.name}</b><span>{s.desc}</span>
              </button>
            ))}
          </div>
          <div className="sect-title" style={{ marginTop: 22 }}>Company / partner logos</div>
          <div className="logo-grid">
            {logos.map((l, i) => (
              <div className="logo-thumb" key={l.url + i}><img src={l.url} alt={l.name} />
                <button type="button" onClick={() => { dirty.current = true; setLogos((p) => p.filter((_, j) => j !== i)); }}><X size={11} /></button></div>
            ))}
          </div>
          <label className="btn btn-ghost btn-sm" style={{ cursor: "pointer" }}><Plus size={13} />Upload logos
            <input type="file" accept="image/*" multiple hidden onChange={(e) => { addLogos(e.target.files); e.target.value = ""; }} /></label>
        </div>
      )}
    </Modal>
  );
}
