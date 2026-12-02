"use client";
/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Calculator, Plus, Printer, RotateCcw, X } from "@/components/icons";
import { sb } from "@/lib/supabase";
import { COST_TABLE } from "@/lib/constants";
import { costsFmt } from "@/lib/utils";
import { useApp } from "@/context/AppContext";
import { Modal } from "../ui";

const SECS = ["transport", "parkfees", "otherfees", "accommodation", "extraaccommodation"] as const;
type Sec = (typeof SECS)[number];
const SEC_LABEL: Record<Sec, [string, string]> = {
  transport: ["TRANSPORT", "+ Add transport line"],
  parkfees: ["PARK FEES", "+ Add park fee line"],
  otherfees: ["ACTIVITIES/OTHER", "+ Add other fee line"],
  accommodation: ["ACCOMMODATION", "+ Add accommodation line"],
  extraaccommodation: ["EXTRA", "+ Add extra accommodation line"],
};
type Itin = { date: string; day: string; dest: string; mp: string; accom: string };
type Line = { label: string; factors: number[] };
type State = {
  title: string; client_name: string; margin: string; pax: string; itin: Itin[];
  sections: Record<Sec, { totalLabel: string; lines: Line[] }>;
};

const DEFAULTS: State = {
  title: "SAFARI ITINERARY & COSTS (2 PAX)", client_name: "", margin: "10", pax: "2",
  itin: [
    { date: "1 Sept", day: "1", dest: "Arrival Julius Nyerere Airport and transfer to Ruaha", mp: "HB", accom: "Ruaha River Lodge" },
    { date: "2 Sept", day: "2", dest: "Full day game drive in Ruaha National Park", mp: "FB", accom: "Ruaha River Lodge" },
    { date: "3 Sept", day: "3", dest: "Morning and Afternoon Game Drives", mp: "FB", accom: "Ruaha River Lodge" },
    { date: "4 Sept", day: "4", dest: "Walking Safari Experience", mp: "FB", accom: "Ruaha Hilltop Lodge" },
    { date: "5 Sept", day: "5", dest: "Full day Wildlife Exploration in Ruaha National Park", mp: "FB", accom: "Ruaha Hilltop Lodge" },
    { date: "6 Sept", day: "6", dest: "Cultural visit or Optional Activity", mp: "FB", accom: "Ruaha Hilltop Lodge" },
    { date: "7 Sept", day: "7", dest: "Transfer to Airport for Departure", mp: "HB", accom: "" },
  ],
  sections: {
    transport: { totalLabel: "Transport total costs", lines: [{ label: "Flight", factors: [175, 2] }, { label: "Safari jeep", factors: [200, 7] }] },
    parkfees: { totalLabel: "Total Park fee costs", lines: [{ label: "Ruaha", factors: [30, 2] }, { label: "Concession", factors: [36, 2, 6] }, { label: "Ranger fee", factors: [25, 2] }, { label: "Walking Activity", factors: [25, 2] }, { label: "Cultural visit fee", factors: [100] }] },
    otherfees: { totalLabel: "Total Other Fees", lines: [] },
    accommodation: { totalLabel: "Total accommodation costs", lines: [{ label: "Ruaha River Lodge", factors: [800] }, { label: "Ruaha Hilltop Lodge", factors: [600] }] },
    extraaccommodation: { totalLabel: "Total Extra Accommodation", lines: [] },
  },
};

function fromRow(c: any): State {
  const pax = ((c.title || "").match(/(\d+)\s*PAX/i) || [])[1] || "2";
  const sections: any = {};
  SECS.forEach((s) => {
    const sd = c.sections?.[s];
    sections[s] = { totalLabel: sd?.totalLabel || DEFAULTS.sections[s].totalLabel, lines: (sd?.lines || []).map((l: any) => ({ label: l.label || "", factors: l.factors?.length ? l.factors : [0] })) };
  });
  return {
    title: c.title || "SAFARI ITINERARY & COSTS", client_name: c.client_name || "",
    margin: String(c.margin_pct ?? 10), pax, itin: (c.itin || []).map((r: any) => ({ date: r.date || "", day: r.day || "", dest: r.dest || "", mp: r.mp || "", accom: r.accom || "" })), sections,
  };
}

export async function generateCostReference(): Promise<string> {
  try {
    const { data, error } = await sb.rpc("generate_cost_reference");
    if (!error && data) return data as string;
  } catch { /* fall through */ }
  const { data } = await sb.from(COST_TABLE).select("reference_code").order("created_at", { ascending: false }).limit(1);
  if (data && data.length) {
    const last = (data[0] as any).reference_code || "CST-001000";
    return "CST-" + String(((parseInt(String(last).replace("CST-", "")) || 1000) + 1)).padStart(6, "0");
  }
  return "CST-001001";
}

export default function CostModal({ id, print, onClose }: { id: string | null; print: boolean; onClose: () => void }) {
  const { costs, loadCosts, toast } = useApp();
  const [costId, setCostId] = useState<string | null>(id);
  const [s, setS] = useState<State>(() => {
    const ex = id ? costs.find((c) => c.id === id) : null;
    return ex ? fromRow(ex) : JSON.parse(JSON.stringify(DEFAULTS));
  });
  const [saveMsg, setSaveMsg] = useState("");
  const dirty = useRef(false);
  const timer = useRef<any>(null);

  const totals = useMemo(() => {
    const line = (l: Line) => l.factors.reduce((p, f) => p * (f || 0), 1);
    const sec: any = {};
    SECS.forEach((k) => (sec[k] = s.sections[k].lines.reduce((a, l) => a + line(l), 0)));
    const grand = SECS.reduce((a, k) => a + sec[k], 0);
    const margin = parseFloat(s.margin) || 0;
    const selling = grand + (grand * margin) / 100;
    const pax = parseInt(s.pax, 10) || 1;
    return { line, sec, grand, selling, perPerson: pax > 0 ? selling / pax : 0 };
  }, [s]);

  const mut = (fn: (d: State) => void) => {
    setS((p) => { const d: State = JSON.parse(JSON.stringify(p)); fn(d); return d; });
    dirty.current = true;
  };

  const save = useCallback(async (auto = false, snapshot?: State) => {
    const st = snapshot || s;
    const payload: any = {
      title: st.title, client_name: st.client_name, margin_pct: parseFloat(st.margin) || 0,
      itin: st.itin, sections: st.sections, grand_total: totals.grand, selling_price: totals.selling, cost_per_person: totals.perPerson,
    };
    try {
      if (costId) {
        const { error } = await sb.from(COST_TABLE).update(payload).eq("id", costId);
        if (error) throw error;
        if (!auto) toast("Cost updated!", "success");
      } else {
        payload.reference_code = await generateCostReference();
        const { error } = await sb.from(COST_TABLE).insert([payload]);
        if (error) throw error;
        toast("Cost created!", "success");
      }
      await loadCosts();
      if (!auto) onClose();
      return true;
    } catch (e: any) { toast("Error saving cost: " + e.message, "error"); return false; }
  }, [s, totals, costId, loadCosts, onClose, toast]);

  // debounced auto-save (only for already-saved estimates, like the original)
  useEffect(() => {
    if (!dirty.current || !costId) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      setSaveMsg("Saving…");
      const ok = await save(true);
      dirty.current = false;
      setSaveMsg(ok ? "Saved" : "");
      setTimeout(() => setSaveMsg(""), 2000);
    }, 800);
    return () => clearTimeout(timer.current);
  }, [s, costId, save]);

  const doPrint = useCallback(() => {
    document.body.classList.add("printing-cost");
    window.print();
    setTimeout(() => document.body.classList.remove("printing-cost"), 300);
  }, []);
  useEffect(() => { if (print) { const t = setTimeout(doPrint, 400); return () => clearTimeout(t); } }, [print, doPrint]);

  const setPax = (v: string) => mut((d) => {
    d.pax = v; const n = parseInt(v, 10) || 1;
    d.title = /\(\s*\d+\s*PAX\s*\)/i.test(d.title) ? d.title.replace(/\(\s*\d+\s*PAX\s*\)/i, `(${n} PAX)`) : (d.title.trim() + ` (${n} PAX)`).trim();
  });

  const fmtN = costsFmt;
  return (
    <Modal title={<span>Cost estimate {costId ? "" : "(new)"}</span>} icon={<Calculator size={18} />} width={900} onClose={onClose}
      footer={<>
        <span className="sub no-print" style={{ marginRight: "auto" }}>{saveMsg}</span>
        <button className="btn btn-ghost no-print" onClick={() => { if (window.confirm("Reset to the default template?")) { setS(JSON.parse(JSON.stringify({ ...DEFAULTS, itin: [], sections: Object.fromEntries(SECS.map((k) => [k, { totalLabel: DEFAULTS.sections[k].totalLabel, lines: [] }])) }))); dirty.current = true; } }}><RotateCcw size={14} />Reset</button>
        <button className="btn btn-ghost no-print" onClick={doPrint}><Printer size={14} />Print / PDF</button>
        <button className="btn btn-dark no-print" onClick={() => save(false)}>Save estimate</button>
      </>}>
      <div className="cost-bg" style={{ margin: "-22px -24px" }}>
        <div className="cost-page">
          <div className="cost-hdr">
            <img src="/logo.png" alt="" />
            <div style={{ flex: 1 }}>
              <input value={s.title} onChange={(e) => mut((d) => { d.title = e.target.value; })} placeholder="Document title…" />
              <input style={{ fontSize: ".85rem", marginTop: 4 }} value={s.client_name} onChange={(e) => mut((d) => { d.client_name = e.target.value; })} placeholder="Client name…" />
              <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 4, fontSize: ".72rem", letterSpacing: ".1em" }}>PAX<input style={{ fontSize: ".85rem", width: 70, textAlign: "center" }} type="number" min="1" value={s.pax} onChange={(e) => setPax(e.target.value)} /></div>
              <div><small>SAFARI ASAP</small></div>
            </div>
          </div>
          <div className="cost-body">
            <table className="cost-itin">
              <thead><tr><th style={{ width: 70 }}>Date</th><th style={{ width: 44 }}>Day</th><th>Destination / Activity</th><th style={{ width: 48 }}>MP</th><th style={{ width: 150 }}>Accommodation</th>
                <th style={{ width: 28 }} className="no-print"><button className="icon-btn" style={{ width: 22, height: 22 }} onClick={() => mut((d) => { d.itin.push({ date: "", day: String(d.itin.length + 1), dest: "", mp: "", accom: "" }); })}><Plus size={12} /></button></th></tr></thead>
              <tbody>
                {s.itin.map((r, i) => (
                  <tr key={i}>
                    {(["date", "day", "dest", "mp", "accom"] as const).map((k) => (
                      <td key={k}><input value={r[k]} onChange={(e) => mut((d) => { d.itin[i][k] = e.target.value; })} style={k === "day" ? { textAlign: "center" } : undefined} /></td>
                    ))}
                    <td className="no-print"><button className="icon-btn del" style={{ width: 22, height: 22 }} onClick={() => mut((d) => { d.itin.splice(i, 1); })}><X size={11} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>

            {SECS.map((k) => (
              <div key={k}>
                <div className="cost-sec">{SEC_LABEL[k][0]}</div>
                {s.sections[k].lines.map((l, li) => (
                  <div className="cost-line" key={li}>
                    <input className="lbl" style={{ flex: 1 }} value={l.label} placeholder="Description…" onChange={(e) => mut((d) => { d.sections[k].lines[li].label = e.target.value; })} />
                    <div className="rates">
                      {l.factors.map((f, fi) => (
                        <span key={fi} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                          {fi > 0 && <span className="sub">×</span>}
                          <input className="fac" type="number" min="0" step="any" value={f} onChange={(e) => mut((d) => { d.sections[k].lines[li].factors[fi] = parseFloat(e.target.value) || 0; })} />
                        </span>
                      ))}
                    </div>
                    <button className="cost-add no-print" onClick={() => mut((d) => { d.sections[k].lines[li].factors.push(1); })}>+×</button>
                    <span className="sub">=</span>
                    <div className="res">{fmtN(totals.line(l))}</div>
                    <button className="icon-btn del no-print" style={{ width: 24, height: 24 }} onClick={() => mut((d) => { d.sections[k].lines.splice(li, 1); })}><X size={12} /></button>
                  </div>
                ))}
                <button className="cost-add no-print" onClick={() => mut((d) => { d.sections[k].lines.push({ label: "", factors: [0] }); })}>{SEC_LABEL[k][1]}</button>
                <div className="cost-tot">
                  <input value={s.sections[k].totalLabel} onChange={(e) => mut((d) => { d.sections[k].totalLabel = e.target.value; })} />
                  <span>{fmtN(totals.sec[k])}</span>
                </div>
              </div>
            ))}

            <div className="cost-grand">
              <div className="f">Safari total costs = {SECS.map((k) => fmtN(totals.sec[k])).join(" + ")}</div>
              <div className="cost-calc" style={{ padding: 0 }}><span>Safari total costs =</span><div className="v">{fmtN(totals.grand)}</div></div>
            </div>
            <div className="cost-calc"><label>Margin</label>
              <input type="number" min="0" max="100" step="0.1" value={s.margin} onChange={(e) => mut((d) => { d.margin = e.target.value; })} /><span>%</span></div>
            <div className="cost-calc"><label>Selling price =</label><div className="v">{fmtN(totals.selling)}</div></div>
            <div className="cost-calc"><label>Cost per person =</label><div className="v gold">${fmtN(totals.perPerson)}</div></div>
          </div>
          <div className="cost-foot"><img src="/logo.png" alt="" /><span>Safari Asap • Tanzania Safari Specialists • Quote valid 30 days</span></div>
        </div>
      </div>
    </Modal>
  );
}
