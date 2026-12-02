"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import { FileText, FileType2, Loader2 } from "@/components/icons";
import { LANGUAGES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { useApp } from "@/context/AppContext";
import type { Row } from "@/lib/types";
import { buildPDFHTML } from "@/lib/export/pdf";
import { generateWordDoc } from "@/lib/export/word";
import { translateItinerary } from "@/lib/export/translate";
import { Modal } from "../ui";

export default function ExportModal({ itin, format, onClose }: { itin: Row; format: "pdf" | "docx"; onClose: () => void }) {
  const { toast } = useApp();
  const [lang, setLang] = useState("en");
  const [busy, setBusy] = useState(false);

  async function go() {
    // open the tab synchronously (inside the click) so pop-up blockers allow it
    const win = format === "pdf" ? window.open("", "_blank") : null;
    if (format === "pdf" && !win) return toast("Please allow pop-ups for PDF export", "error");
    setBusy(true);
    try {
      const it = lang !== "en" ? await translateItinerary(itin, lang) : itin;
      if (format === "docx") {
        await generateWordDoc(it, lang);
      } else if (win) {
        toast("Generating PDF…", "info");
        const html = buildPDFHTML(it, it.pdf_style || "classic", lang);
        win.document.write(html);
        win.document.close();
        win.onload = () => setTimeout(() => win.print(), 900);
        toast("PDF ready — use Print → Save as PDF", "success");
      }
      onClose();
    } catch (e: any) {
      win?.close();
      toast("Export failed: " + (e?.message || e), "error");
    }
    setBusy(false);
  }

  return (
    <Modal title={format === "docx" ? "Export Word document" : "Export PDF"} icon={format === "docx" ? <FileType2 size={18} /> : <FileText size={18} />} width={560} onClose={onClose}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-dark" disabled={busy} onClick={go}>
          {busy && <Loader2 size={14} className="spin" />}{busy ? "Translating…" : format === "docx" ? "Export Word (.docx)" : "Print / Save PDF"}
        </button></>}>
      <p className="sub" style={{ marginTop: 0 }}>Choose the language for <b>{itin.title}</b>. Non-English exports are machine-translated.</p>
      <div className="lang-grid">
        {LANGUAGES.map((l) => (
          <button key={l.code} type="button" className={cn("lang", lang === l.code && "on")} onClick={() => setLang(l.code)}><b className="mono lc">{l.code.toUpperCase()}</b>{l.name}</button>
        ))}
      </div>
    </Modal>
  );
}
