"use client";
/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
import { ReactNode, useEffect, useRef, useState } from "react";
import { X, Plus, Loader2, ImagePlus, CheckCircle2, AlertCircle } from "@/components/icons";
import { cn } from "@/lib/utils";
import { uploadSingleImg } from "@/lib/upload";

export function Modal({
  title, icon, onClose, width = 720, children, footer, tabs,
}: {
  title: ReactNode; icon?: ReactNode; onClose: () => void; width?: number;
  children: ReactNode; footer?: ReactNode; tabs?: ReactNode;
}) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: width }}>
        <div className="modal-hdr">
          <h2>{icon}{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        {tabs}
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-ftr">{footer}</div>}
      </div>
    </div>
  );
}

export function Tabs({ items, value, onChange }: { items: { label: string; icon?: ReactNode }[]; value: number; onChange: (i: number) => void }) {
  return (
    <div className="tabs">
      {items.map((t, i) => (
        <button key={t.label} type="button" className={cn("tab-btn", value === i && "on")} onClick={() => onChange(i)}>
          {t.icon}{t.label}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, req, hint, full, children }: { label?: string; req?: boolean; hint?: string; full?: boolean; children: ReactNode }) {
  return (
    <div className={cn("field", full && "full")}>
      {label && <label>{label}{req && <span className="req"> *</span>}</label>}
      {children}
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}

export function Alert({ kind, children }: { kind: "error" | "success"; children: ReactNode }) {
  return <div className={cn("alert", kind)}>{children}</div>;
}

export function Empty({ icon, title, text }: { icon: ReactNode; title: string; text?: string }) {
  return <div className="empty">{icon}<h3>{title}</h3>{text && <p>{text}</p>}</div>;
}

export function StatusBadge({ s }: { s?: string }) {
  const v = s || "draft";
  return <span className={cn("badge", "b-" + v)}><i />{v}</span>;
}

/** list of single-line text items with add/remove */
export function DynList({ items, onChange, placeholder, addLabel = "Add" }: {
  items: string[]; onChange: (v: string[]) => void; placeholder: string; addLabel?: string;
}) {
  return (
    <div>
      {items.map((v, i) => (
        <div className="dyn-item" key={i}>
          <input className="f-input" value={v} placeholder={placeholder}
            onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))} />
          <button type="button" className="icon-btn del" onClick={() => onChange(items.filter((_, j) => j !== i))}><X size={14} /></button>
        </div>
      ))}
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange([...items, ""])}><Plus size={14} />{addLabel}</button>
    </div>
  );
}

/** drag-and-drop single image uploader that reports a public URL */
export function ImageZone({ value, onChange, bucket, pathPfx, label = "Click or drop an image" }: {
  value: string; onChange: (url: string) => void; bucket: string; pathPfx: string; label?: string;
}) {
  const [state, setState] = useState<{ k: "idle" | "up" | "ok" | "err"; msg?: string }>({ k: "idle" });
  const [drag, setDrag] = useState(false);
  const [local, setLocal] = useState("");
  async function go(file?: File) {
    if (!file) return;
    setLocal(URL.createObjectURL(file));
    setState({ k: "up", msg: "Uploading " + file.name + "…" });
    try {
      const url = await uploadSingleImg(file, bucket, pathPfx);
      onChange(url);
      setState({ k: "ok", msg: "Uploaded successfully" });
      setTimeout(() => setState({ k: "idle" }), 2500);
    } catch (e: any) {
      setLocal("");
      setState({ k: "err", msg: "Upload failed: " + (e?.message || e) });
    }
  }
  const src = local || value;
  return (
    <div>
      {src ? (
        <div className="preview">
          <img src={src} alt="" />
          <div style={{ flex: 1, minWidth: 0 }}>
            <input className="f-input" value={value} onChange={(e) => { setLocal(""); onChange(e.target.value); }} placeholder="Image URL" />
          </div>
          <button type="button" className="icon-btn del" onClick={() => { setLocal(""); onChange(""); }}><X size={14} /></button>
        </div>
      ) : (
        <div className={cn("zone", drag && "drag")}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); go(e.dataTransfer.files[0]); }}>
          <input type="file" accept="image/*" onChange={(e) => { go(e.target.files?.[0]); e.target.value = ""; }} />
          <ImagePlus size={22} /><div>{label}</div><div className="hint">Max 10 MB</div>
        </div>
      )}
      {state.k !== "idle" && (
        <div className={cn("status-bar", state.k === "up" ? "up" : state.k === "ok" ? "ok" : "err")}>
          {state.k === "up" ? <Loader2 size={14} className="spin" /> : state.k === "ok" ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
          {state.msg}
        </div>
      )}
    </div>
  );
}

/** multi-file dropzone */
export function MultiZone({ onFiles, disabled, label }: { onFiles: (f: File[]) => void; disabled?: boolean; label: string }) {
  const [drag, setDrag] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className={cn("zone", drag && "drag")}
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); if (!disabled) onFiles([...e.dataTransfer.files].filter((f) => f.type.startsWith("image/"))); }}>
      <input ref={ref} type="file" accept="image/*" multiple disabled={disabled}
        onChange={(e) => { onFiles([...(e.target.files || [])]); e.target.value = ""; }} />
      <ImagePlus size={22} /><div>{label}</div><div className="hint">JPG / PNG / WebP · max 10 MB each</div>
    </div>
  );
}

export function useBusy() {
  const [busy, setBusy] = useState(false);
  return [busy, async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } finally { setBusy(false); } }] as const;
}
