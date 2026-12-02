"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from "react";
import { More, Plus, Spark, TrendUpI, TrendDownI, ChevronDown, Open } from "@/components/icons";
import { useApp, useOpeners } from "@/context/AppContext";
import { cn, money } from "@/lib/utils";
import PageHead from "@/components/PageHead";

const RANGES = [
  { id: "7", label: "7 days", days: 7 }, { id: "30", label: "30 days", days: 30 },
  { id: "90", label: "90 days", days: 90 }, { id: "365", label: "12 months", days: 365 }, { id: "all", label: "All time", days: 0 },
];
const WIDGETS = [
  { id: "pipeline", label: "Itinerary pipeline" }, { id: "revenue", label: "Invoiced revenue" }, { id: "monthly", label: "Monthly activity" },
  { id: "invoices", label: "Invoices" }, { id: "clients", label: "Clients" }, { id: "insights", label: "Insights" },
];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAY_MS = 86400000;
const dow = (d: Date) => (d.getDay() + 6) % 7;
const pct = (cur: number, prev: number) => (prev === 0 ? (cur > 0 ? 100 : 0) : Math.round(((cur - prev) / prev) * 100));

function Delta({ v }: { v: number }) {
  return <span className={cn("pill", v < 0 && "down")}>{v < 0 ? <TrendDownI size={11} /> : <TrendUpI size={11} />}{Math.abs(v)}%</span>;
}

function Dots({ counts, tone }: { counts: number[]; tone: "green" | "blue" }) {
  const max = Math.max(...counts, 1);
  const peak = counts.indexOf(Math.max(...counts));
  return (
    <div className={cn("dotchart", tone === "blue" && "blue")} title={counts.map((c, i) => `${DAYS[i]} ${c}`).join(" · ")}>
      {counts.map((c, i) => {
        const n = Math.max(1, Math.round((c / max) * 8));
        return <div className="c" key={i}>{Array.from({ length: n }).map((_, j) => <i key={j} className={cn(i === peak && c > 0 && "hot")} />)}</div>;
      })}
    </div>
  );
}

export default function Dashboard() {
  const { itins, invoices, user } = useApp();
  const open = useOpeners();
  const [range, setRange] = useState("30");
  const [sel, setSel] = useState(2);
  const [hidden, setHidden] = useState<string[]>([]);
  const [wMenu, setWMenu] = useState(false);
  const [rMenu, setRMenu] = useState(false);
  const [ask, setAsk] = useState("");
  const [ins, setIns] = useState(0);

  useEffect(() => { try { const v = localStorage.getItem("sa_hidden_widgets"); if (v) setHidden(JSON.parse(v)); } catch { /* storage unavailable */ } }, []);
  const toggleW = (id: string) => setHidden((h) => {
    const n = h.includes(id) ? h.filter((x) => x !== id) : [...h, id];
    try { localStorage.setItem("sa_hidden_widgets", JSON.stringify(n)); } catch { /* ignore */ }
    return n;
  });
  useEffect(() => { const t = setInterval(() => setIns((i) => (i + 1) % 3), 6000); return () => clearInterval(t); }, []);

  const d = useMemo(() => {
    const r = RANGES.find((x) => x.id === range)!;
    const now = Date.now();
    const from = r.days ? now - r.days * DAY_MS : 0;
    const prevFrom = r.days ? from - r.days * DAY_MS : 0;
    const inR = (t: string | undefined, a: number, b: number) => { const x = t ? new Date(t).getTime() : 0; return x >= a && x < b; };
    const cur = itins.filter((i) => inR(i.created_at, from, now + DAY_MS));
    const prev = r.days ? itins.filter((i) => inR(i.created_at, prevFrom, from)) : [];
    const invCur = invoices.filter((i) => i.status !== "cancelled" && inR(i.invoice_date || i.created_at, from, now + 90 * DAY_MS));
    const invPrev = r.days ? invoices.filter((i) => i.status !== "cancelled" && inR(i.invoice_date || i.created_at, prevFrom, from)) : [];
    const sum = (a: any[], f: (x: any) => number) => a.reduce((s, x) => s + f(x), 0);
    const stages = ["draft", "sent", "confirmed", "archived"].map((s) => ({
      s, n: cur.filter((i) => (i.status || "draft") === s).length, p: prev.filter((i) => (i.status || "draft") === s).length,
    }));
    const months = Array.from({ length: 6 }, (_, k) => {
      const dt = new Date(); dt.setDate(1); dt.setMonth(dt.getMonth() - (5 - k));
      const n = itins.filter((i) => { const c = new Date(i.created_at); return c.getFullYear() === dt.getFullYear() && c.getMonth() === dt.getMonth(); }).length;
      return { label: dt.toLocaleString("en", { month: "short" }), n };
    });
    const wd = (a: any[], key = "created_at") => { const c = Array(7).fill(0); a.forEach((x) => { const t = new Date(x[key] || x.created_at); if (!isNaN(+t)) c[dow(t)]++; }); return c; };
    const clients = new Set(cur.map((i) => (i.client_name || "").trim().toLowerCase()).filter(Boolean));
    const clientsPrev = new Set(prev.map((i) => (i.client_name || "").trim().toLowerCase()).filter(Boolean));
    const total = sum(invCur, (i) => Number(i.total_amount) || 0);
    const collected = sum(invCur, (i) => Number(i.amount_paid) || 0);
    const outstanding = sum(invCur.filter((i) => i.status !== "paid"), (i) => Number(i.balance_due) || 0);
    const drafts = sum(invCur.filter((i) => i.status === "draft"), (i) => Number(i.total_amount) || 0);
    const confirmed = stages[2].n;
    const avgVal = cur.filter((i) => Number(i.total_price) > 0);
    return {
      cur, prev, stages, months, total, totalPrev: sum(invPrev, (i) => Number(i.total_amount) || 0), collected, outstanding, drafts,
      invCount: invCur.length, invPrev: invPrev.length, invWd: wd(invCur, "invoice_date"), itWd: wd(cur),
      clients: clients.size, clientsPrev: clientsPrev.size,
      confirmRate: cur.length ? Math.round((confirmed / cur.length) * 100) : 0,
      collectRate: total ? Math.round((collected / total) * 100) : 0,
      avgValue: avgVal.length ? sum(avgVal, (i) => Number(i.total_price)) / avgVal.length : 0,
    };
  }, [itins, invoices, range]);

  const maxStage = Math.max(...d.stages.map((s) => s.n), 1);
  const stageLabels = ["Drafts", "Sent to clients", "Confirmed", "Archived"];
  const stageTotal = d.cur.length || 1;
  const bars = d.total || 1;
  const maxM = Math.max(...d.months.map((m) => m.n), 1);
  const peakM = d.months.reduce((a, m, i) => (m.n > d.months[a].n ? i : a), 0);
  const step = d.months.map((m, i) => { const x = 14 + i * 54, y = 96 - (m.n / maxM) * 70; return { x, y, m }; });
  const stepPath = step.map((p, i) => (i === 0 ? `M${p.x - 14},${p.y} H${p.x + 14}` : `V${p.y} H${p.x + 14}`)).join(" ");
  const insights = [
    { big: d.confirmRate + "%", text: "of itineraries created in this period have been confirmed by clients.", sub: `${d.stages[2].n} confirmed out of ${d.cur.length}.` },
    { big: d.collectRate + "%", text: "of invoiced revenue has been collected.", sub: `${money(d.collected, 0)} collected, ${money(d.outstanding, 0)} still outstanding.` },
    { big: money(d.avgValue, 0), text: "is the average itinerary value in this period.", sub: `${d.cur.length} itineraries created, ${d.clients} unique clients.` },
  ];
  const results = ask.trim()
    ? itins.filter((i) => [i.title, i.client_name, i.reference_code].some((v) => String(v || "").toLowerCase().includes(ask.toLowerCase()))).slice(0, 5) : [];
  const show = (id: string) => !hidden.includes(id);
  const rLabel = RANGES.find((r) => r.id === range)!.label;
  const hello = user?.username ? user.username.split(/[\s@]/)[0] : "";

  return (
    <>
      <PageHead title="Overview" sub={hello ? `Welcome back, ${hello}. Here is how Safari ASAP is doing.` : undefined}>
        <div style={{ position: "relative" }}>
          <button className="btn btn-ghost" onClick={() => { setRMenu(!rMenu); setWMenu(false); }}>Last {rLabel.toLowerCase()} <ChevronDown size={13} /></button>
          {rMenu && <div className="menu">{RANGES.map((r) => <button key={r.id} onClick={() => { setRange(r.id); setRMenu(false); }}>{r.id === "all" ? "All time" : "Last " + r.label}</button>)}</div>}
        </div>
        <span className="sub">{range === "all" ? "no comparison" : "compared to previous period"}</span>
        <div style={{ position: "relative" }}>
          <button className="btn btn-ghost" onClick={() => { setWMenu(!wMenu); setRMenu(false); }}>Widgets <Plus size={13} /></button>
          {wMenu && (
            <div className="menu">
              {WIDGETS.map((w) => (
                <button key={w.id} onClick={() => toggleW(w.id)}>
                  <input type="checkbox" readOnly checked={show(w.id)} />{w.label}
                </button>
              ))}
            </div>
          )}
        </div>
        <button className="btn btn-dark" onClick={() => open.itin(null)}><Plus size={14} />New itinerary</button>
      </PageHead>

      <div className="dash-grid">
        {show("pipeline") && (
          <div className="card" style={{ paddingBottom: 14 }}>
            <div className="card-head"><h3>Itinerary pipeline</h3><span className="dots-btn"><More size={16} /></span></div>
            <div style={{ position: "relative" }}>
              <div className="funnel">
                {d.stages.map((s, i) => (
                  <div key={s.s} className={cn("col", sel === i && "on")} onClick={() => setSel(i)}>
                    <div><div className="lbl">{stageLabels[i]}</div><div className="val">{s.n}</div></div>
                    <div className={cn("bar", ["stripe-s", "stripe-b", "stripe-o", "stripe-s"][i])} style={{ height: `${Math.max(4, (s.n / maxStage) * 62)}%` }} />
                  </div>
                ))}
              </div>
              <div className="tooltip" style={{ left: `${sel * 25 + 3}%`, bottom: 108 }}>
                {d.stages[sel].n} itineraries <span className="sub">| Share: {Math.round((d.stages[sel].n / stageTotal) * 100)}% | vs prev: {d.stages[sel].n - d.stages[sel].p >= 0 ? "+" : ""}{d.stages[sel].n - d.stages[sel].p}</span>
              </div>
            </div>
            <div className="ask">
              <div className="t"><Spark size={13} />Find an itinerary or client</div>
              <input value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="Type a client name, title or reference…" />
              {results.length > 0 && (
                <div className="ask-res">{results.map((r) => <button key={r.id} onClick={() => open.itin(r.id)}><span>{r.title} <span className="tag">{r.client_name || "no client"}</span></span><Open size={13} /></button>)}</div>
              )}
              {ask.trim() && !results.length && <div className="sub" style={{ marginTop: 8 }}>No matches</div>}
            </div>
          </div>
        )}
        {show("revenue") && (
          <div className="card">
            <div className="card-head"><h3>Invoiced revenue</h3><span className="dots-btn"><More size={16} /></span></div>
            <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "10px 0 18px" }}>
              <span className="stat-big">{money(d.total, 0)}</span>{range !== "all" && <Delta v={pct(d.total, d.totalPrev)} />}
            </div>
            <div style={{ borderTop: "1px solid var(--line)", paddingTop: 4 }}>
              {[["Collected", d.collected, "stripe-o"], ["Outstanding", d.outstanding, "stripe-b"], ["Draft invoices", d.drafts, "stripe-s"]].map(([l, v, c]) => (
                <div key={l as string}>
                  <div className="row-between"><span>{l as string}</span><b className="mono">{money(v as number, 0)}</b></div>
                  <div className="hbar"><i className={c as string} style={{ width: `${Math.min(100, ((v as number) / bars) * 100)}%` }} /></div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="dash-grid-2">
        {show("monthly") && (
          <div className="card">
            <div className="card-head"><h3>Monthly activity</h3><span className="dots-btn"><More size={16} /></span></div>
            <div className="sub" style={{ marginBottom: 6 }}>Itineraries created per month</div>
            <svg className="step-chart" viewBox="0 0 330 120" preserveAspectRatio="none">
              {step.map((p) => <rect key={p.m.label} x={p.x - 10} y={p.y} width={20} height={106 - p.y} fill="rgba(241,146,51,.16)" />)}
              <path d={stepPath} fill="none" stroke="#f19233" strokeWidth="2.2" strokeLinejoin="round" />
              <circle cx={step[peakM].x} cy={step[peakM].y} r="4" fill="#3c2414" />
            </svg>
            <div style={{ display: "flex", justifyContent: "space-between", padding: "0 4px", marginTop: 2 }}>
              {d.months.map((m) => <span key={m.label} className="sub">{m.label}</span>)}
            </div>
            <div style={{ position: "absolute", top: 20, right: 70 }}><span className="chip">Peak: {d.months[peakM].label} ({d.months[peakM].n})</span></div>
          </div>
        )}
        {(show("invoices") || show("clients")) && (
          <div className="stack">
            {show("invoices") && (
              <div className="card">
                <div className="card-head" style={{ marginBottom: 4 }}><h3>Invoices</h3><span className="dots-btn"><More size={16} /></span></div>
                <div className="mini-metric">
                  <span className="stat-big" style={{ fontSize: "2.6rem" }}>{d.invCount}</span>
                  <Dots counts={d.invWd} tone="green" />
                  <div style={{ textAlign: "right" }}><div className="sub">vs previous</div><b>{d.invCount - d.invPrev >= 0 ? "+" : ""}{d.invCount - d.invPrev}</b></div>
                </div>
              </div>
            )}
            {show("clients") && (
              <div className="card">
                <div className="card-head" style={{ marginBottom: 4 }}><h3>Clients</h3><span className="dots-btn"><More size={16} /></span></div>
                <div className="mini-metric">
                  <span className="stat-big" style={{ fontSize: "2.6rem" }}>{d.clients}</span>
                  <Dots counts={d.itWd} tone="blue" />
                  <div style={{ textAlign: "right" }}><div className="sub">vs previous</div><b>{d.clients - d.clientsPrev >= 0 ? "+" : ""}{d.clients - d.clientsPrev}</b></div>
                </div>
              </div>
            )}
          </div>
        )}
        {show("insights") && (
          <div className="card insight">
            <span className="tagi">Insights</span>
            <div className="big">{insights[ins].big}</div>
            <p style={{ margin: "10px 0 4px", fontSize: "1.05rem", fontWeight: 500, lineHeight: 1.35 }}>{insights[ins].text}</p>
            <p style={{ margin: 0, fontSize: ".78rem", opacity: .8 }}>{insights[ins].sub}</p>
            <div className="insight-dots">{[0, 1, 2].map((i) => <b key={i} className={cn(i === ins && "on")} onClick={() => setIns(i)} style={{ cursor: "pointer" }} />)}</div>
          </div>
        )}
      </div>
      {!WIDGETS.some((w) => show(w.id)) && <div className="card" style={{ marginTop: 16 }}><div className="empty"><h3>All widgets hidden</h3><p>Use the Widgets menu to bring them back.</p></div></div>}
    </>
  );
}
