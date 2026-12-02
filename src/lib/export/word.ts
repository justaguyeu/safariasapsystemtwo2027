// @ts-nocheck — ported 1:1 from the original dashboard.html
import * as docx from "docx";
import { safeJSON, fmtDate } from "../utils";
import { resolveAccom, resolveGalPhotos, getLangLabel } from "./pdf";
import { allGalImgs, allAccoms, notify } from "./context";

   export async function generateWordDoc(it, lang) {
  lang = lang || "en";
  notify("Generating Word document…", "info");
  try {
    
    const {
      Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
      Header, Footer, AlignmentType, HeadingLevel, BorderStyle, WidthType,
      ShadingType, VerticalAlign, PageNumber, PageBreak, ImageRun,
    } = docx;

    /* ── palette (matches pdfStyleClassic) ── */
    const DARK   = "3C2414";
    const GOLD   = "F19233";
    const CREAM  = "E8D5A8";
    const LINEN  = "FAF7F0";
    const TXT    = "5C3E22";
    const SUBC   = "9C7A50";
    const ALTROW = "F7F2EA";
    const WHITE  = "FFFFFF";
    const GREEN  = "27AE60";
    const RED    = "C0392B";

    const PAGE_W = 11906, PAGE_H = 16838, MARGIN = 900;

    const noBorder  = { style: BorderStyle.NONE, size: 0, color: WHITE };
    const noBorders = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder };
    const thinBorder = { style: BorderStyle.SINGLE, size: 2, color: "D8CBB0" };
    const gridBorders = { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder };

    /* ── image helpers ── */
    const fetchImg = async (url) => {
      if (!url) return null;
      try {
        const r = await fetch(url);
        if (!r.ok) return null;
        const buf = await r.arrayBuffer();
        const ext = (url.split(".").pop() || "png").toLowerCase().split("?")[0];
        const type = ext.includes("jpg") || ext.includes("jpeg") ? "jpeg" : "png";
        return { data: buf, type };
      } catch (e) { return null; }
      };
      function createDayBadgeImage(dayNumber, isBold) {
  return new Promise((resolve) => {
    const scale = 4; // crisp resolution for print
    const w = 210, h = 64;
    const canvas = document.createElement("canvas");
    canvas.width = w * scale;
    canvas.height = h * scale;
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);

    const bg = isBold ? "#F19233" : "#3C2414"; // matches your theme colors
    const slant = 26; // how sharp the angled edge is

    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w - slant, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 30px Oswald, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("DAY " + dayNumber, (w - slant) / 2 + 4, h / 2 + 2);

    canvas.toBlob((blob) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsArrayBuffer(blob);
    }, "image/png");
  });
}
    const imgPara = (imgData, w, h, align) =>
      new Paragraph({
        alignment: align || AlignmentType.CENTER,
        spacing: { before: 40, after: 40 },
        children: [new ImageRun({ data: imgData.data, type: imgData.type, transformation: { width: w, height: h } })],
      });
    const imageGrid = async (urls, cols, cellW, cellH) => {
      if (!urls || !urls.length) return null;
      cols = cols || 2;
      const bufs = await Promise.all(urls.slice(0, 6).map(fetchImg));
      const valid = bufs.filter(Boolean);
      if (!valid.length) return null;
      const colWidth = Math.floor(9350 / cols);
      const rows = [];
      for (let i = 0; i < valid.length; i += cols) {
        const cells = [];
        for (let j = i; j < i + cols; j++) {
          cells.push(new TableCell({
            borders: noBorders,
            width: { size: colWidth, type: WidthType.DXA },
            margins: { top: 40, bottom: 40, left: 40, right: 40 },
            children: [valid[j] ? imgPara(valid[j], cellW, cellH) : new Paragraph("")],
          }));
        }
        rows.push(new TableRow({ children: cells }));
      }
      return new Table({ width: { size: 9350, type: WidthType.DXA }, rows });
    };

    /* ── text helpers ── */
    const run = (txt, o = {}) => new TextRun(Object.assign({ text: txt, font: "Calibri", size: 22, color: TXT }, o));
    const para = (children, o = {}) =>
      new Paragraph(Object.assign({ spacing: { before: 80, after: 80 } }, o, { children }));
    const pageBreak = () => new Paragraph({ children: [new PageBreak()] });
    const divider = (color) =>
      new Paragraph({
        border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: color || GOLD, space: 4 } },
        spacing: { after: 160 },
      });

    /* Section header: gold small-caps label + line, like pdfSectionHdr() */
    const sectionHdr = (label) =>
      new Paragraph({
        spacing: { before: 300, after: 160 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: "F0DFC4", space: 6 } },
        children: [
          new TextRun({ text: label.toUpperCase(), font: "Calibri", size: 18, bold: true, color: GOLD, characterSpacing: 20 }),
        ],
      });

    /* Dark "hero strip" used on the cover + day-by-day + inclusions pages,
       mirrors <div style="background:${dkBrn}"> header bar in the PDF */
    const darkBar = (children) =>
      new Table({
        width: { size: 9350, type: WidthType.DXA },
        rows: [new TableRow({ children: [
          new TableCell({
            borders: noBorders,
            shading: { fill: DARK, type: ShadingType.CLEAR },
            margins: { top: 160, bottom: 160, left: 220, right: 220 },
            children,
          }),
        ] })],
      });

    const footerDark = () =>
      new Table({
        width: { size: 9350, type: WidthType.DXA },
        rows: [new TableRow({ children: [
          new TableCell({
            borders: noBorders,
            shading: { fill: DARK, type: ShadingType.CLEAR },
            margins: { top: 90, bottom: 90, left: 220, right: 220 },
            children: [new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [new TextRun({ text: "CONFIDENTIAL PROPOSAL", font: "Calibri", size: 14, color: "F1BE7A", characterSpacing: 20 })],
            })],
          }),
        ] })],
      });

    /* ══════════════════════════════════════════════
       DATA
       ══════════════════════════════════════════════ */
    const wl   = safeJSON(it.welcome_letter, {});
    const incl = safeJSON(it.inclusions, []);
    const excl = safeJSON(it.exclusions, []);
    const hi   = safeJSON(it.highlights, []);
    const days = safeJSON(it.days, []);
    const pt   = safeJSON(it.pricing_table, []);
    const surcharges = safeJSON(it.surcharges, []);
    const cur  = it.price_currency || "USD";
    const sym  = { USD: "$", EUR: "€", GBP: "£", TZS: "TSh" }[cur] || "$";

    /* ══════════════════════════════════════════════
       COVER PAGE  (mirrors pdfStyleClassic PAGE 1)
       ══════════════════════════════════════════════ */
    const coverChildren = [];
    if (lang !== "en")
      coverChildren.push(para([run("Language: " + getLangLabel(lang), { bold: true, color: GOLD })]));

    const metaItems = [
      ["Duration", it.duration_label || ""],
      ["Group", it.group_size ? it.group_size + " Pax" : ""],
      ["Arrival", it.arrival_date ? fmtDate(it.arrival_date) : ""],
      ["Departure", it.start_date ? fmtDate(it.start_date) : ""],
      ["Reference", it.reference_code || ""],
    ].filter((x) => x[1]);

    const coverBarChildren = [
      new Paragraph({
        spacing: { after: 120 },
        children: [new TextRun({ text: "SAFARI ASAP · ITINERARY PROPOSAL", font: "Calibri", size: 16, color: "E0A85F", characterSpacing: 30 })],
      }),
      new Paragraph({
        spacing: { after: 120 },
        children: [new TextRun({ text: (it.title || "Untitled Itinerary").toUpperCase(), font: "Calibri", size: 40, bold: true, color: WHITE })],
      }),
    ];
    if (it.client_name)
      coverBarChildren.push(new Paragraph({
        spacing: { after: 200 },
        children: [new TextRun({ text: "Prepared for " + it.client_name, font: "Calibri", size: 22, color: CREAM })],
      }));
    if (metaItems.length) {
      const colW = Math.floor(9350 / metaItems.length);
      coverBarChildren.push(new Table({
        width: { size: 9350, type: WidthType.DXA },
        rows: [new TableRow({ children: metaItems.map(([label, val]) =>
          new TableCell({
            borders: noBorders,
            width: { size: colW, type: WidthType.DXA },
            margins: { top: 0, bottom: 0, left: 0, right: 160 },
            children: [
              new Paragraph({ spacing: { after: 30 }, children: [new TextRun({ text: label.toUpperCase(), font: "Calibri", size: 14, color: "D89A55", bold: true, characterSpacing: 15 })] }),
              new Paragraph({ children: [new TextRun({ text: val, font: "Calibri", size: 22, color: CREAM, bold: true })] }),
            ],
          }),
        ) })],
      }));
    }
    coverChildren.push(darkBar(coverBarChildren));
    coverChildren.push(new Paragraph({ spacing: { after: 0 } }));

    const heroImg = it.hero_image ? await fetchImg(it.hero_image) : null;
    if (heroImg) coverChildren.push(imgPara(heroImg, 620, 320));

    if (it.overview) {
      coverChildren.push(sectionHdr("Overview"));
      coverChildren.push(para([run(it.overview, { size: 22 })], { spacing: { after: 220 } }));
    }
    if (hi.length) {
      coverChildren.push(sectionHdr("Tour Highlights"));
      const rows = [];
      for (let i = 0; i < hi.length; i += 2) {
        rows.push(new TableRow({ children: [
          new TableCell({ borders: noBorders, width: { size: 4675, type: WidthType.DXA }, children: [para([run("★  " + hi[i], { color: GOLD, bold: false })], { spacing: { after: 60 } })] }),
          new TableCell({ borders: noBorders, width: { size: 4675, type: WidthType.DXA }, children: [hi[i+1] ? para([run("★  " + hi[i+1], { color: GOLD })], { spacing: { after: 60 } }) : new Paragraph("")] }),
        ] }));
      }
      coverChildren.push(new Table({ width: { size: 9350, type: WidthType.DXA }, rows }));
    }
    coverChildren.push(new Paragraph({ spacing: { before: 200 } }));
    coverChildren.push(footerDark());

    /* ══════════════════════════════════════════════
       WELCOME LETTER PAGE
       ══════════════════════════════════════════════ */
    const wlChildren = [];
    if (wl.greeting || wl.body || wl.signature) {
      wlChildren.push(pageBreak());
      wlChildren.push(darkBar([new Paragraph({ children: [new TextRun({ text: "A PERSONAL WELCOME", font: "Calibri", size: 20, color: GOLD, bold: true, characterSpacing: 20 })] })]));
      wlChildren.push(new Paragraph({ spacing: { after: 120 } }));
      const wlImg = await fetchImg(wl.hero_image || it.hero_image);
      if (wlImg) wlChildren.push(imgPara(wlImg, 620, 300));
      if (wl.greeting) wlChildren.push(para([run(wl.greeting, { bold: true, size: 26, color: DARK })], { spacing: { before: 200, after: 160 } }));
      if (wl.body) wl.body.split("\n").forEach((line) => wlChildren.push(para([run(line || " ", { size: 22 })], { spacing: { before: 40, after: 40 } })));
      if (wl.closing) wlChildren.push(para([run(wl.closing, { italics: true, color: SUBC })], { spacing: { before: 160, after: 60 } }));
      if (wl.signature) wlChildren.push(para([run(wl.signature, { bold: true, size: 24, color: DARK })], { spacing: { after: 40 } }));
      if (wl.date_line) wlChildren.push(para([run(wl.date_line, { size: 18, color: SUBC })]));
      wlChildren.push(new Paragraph({ spacing: { before: 300 } }));
      wlChildren.push(footerDark());
    }

    /* ══════════════════════════════════════════════
       DAY-BY-DAY  (mirrors pdfDaysHTML + day badges)
       ══════════════════════════════════════════════ */
    const dayChildren = [];
    if (days.length) {
      dayChildren.push(pageBreak());
      dayChildren.push(darkBar([new Paragraph({ children: [new TextRun({ text: "DAY-BY-DAY PROGRAMME", font: "Calibri", size: 20, color: GOLD, bold: true, characterSpacing: 20 })] })]));
      dayChildren.push(new Paragraph({ spacing: { after: 160 } }));

      for (const d of days) {
        /* DAY N badge row */
        /* DAY N badge row — uses the canvas-drawn angled banner */
const dayBadgeData = await createDayBadgeImage(d.day, false); // isBold:false → dark-brown banner like your reference
dayChildren.push(new Table({
  width: { size: 9350, type: WidthType.DXA },
  rows: [new TableRow({ children: [
    new TableCell({
      borders: noBorders,
      width: { size: 1600, type: WidthType.DXA },
      margins: { top: 60, bottom: 60, left: 0, right: 0 },
      verticalAlign: VerticalAlign.CENTER,
      children: [
        new Paragraph({
          children: [new ImageRun({ data: dayBadgeData, type: "png", transformation: { width: 132, height: 40 } })],
        }),
      ],
    }),
    new TableCell({
      borders: noBorders,
      width: { size: 7750, type: WidthType.DXA },
      verticalAlign: VerticalAlign.CENTER,
      margins: { left: 160 },
      children: [
        new Paragraph({ children: [new TextRun({ text: d.title || "", font: "Calibri", size: 24, bold: true, color: DARK })] }),
        d.location ? new Paragraph({ children: [new TextRun({ text: "● " + d.location, font: "Calibri", size: 18, color: GOLD, bold: true })] }) : new Paragraph(""),
      ],
    }),
  ] })],
}));
        dayChildren.push(new Paragraph({ spacing: { after: 100 } }));

        if (d.route || d.driving_hours) {
          const bits = [];
          if (d.route) bits.push("→ " + d.route);
          if (d.driving_hours) bits.push("" + d.driving_hours + "h drive");
          dayChildren.push(para([run(bits.join("    "), { color: SUBC, size: 20 })], { spacing: { after: 100 } }));
        }
        if (d.description) dayChildren.push(para([run(d.description, { size: 22 })], { spacing: { after: 120 } }));
        if (d.activities && d.activities.length)
          dayChildren.push(para([run("◈ " + d.activities.join(" · "), { color: SUBC, bold: true, size: 20 })], { spacing: { after: 140 } }));

        const galUrls = resolveGalPhotos(d.gallery_photos || []).map((p) => p.url);
        const galTable = await imageGrid(galUrls, 2, 260, 160);
        if (galTable) { dayChildren.push(galTable); dayChildren.push(new Paragraph({ spacing: { after: 100 } })); }

        /* accommodation shaded panel — mirrors buildAccomBlockHTML */
        const ac = resolveAccom(d.accommodation_id);
        const acName = ac?.name || d.accommodation_name;
        if (acName) {
          const acCellChildren = [
            new Paragraph({ spacing: { after: 60 }, children: [
              new TextRun({ text: acName.toUpperCase(), font: "Calibri", size: 22, bold: true, color: DARK }),
              ac?.level ? new TextRun({ text: "   [" + ac.level.toUpperCase() + "]", font: "Calibri", size: 15, bold: true, color: SUBC }) : new TextRun(""),
            ] }),
          ];
          const metaBits = [];
          if (ac?.location) metaBits.push("" + ac.location);
          if (d.meal_plan) metaBits.push("Meals: " + d.meal_plan);
          if (metaBits.length) acCellChildren.push(new Paragraph({ spacing: { after: 100 }, children: [new TextRun({ text: metaBits.join("   "), font: "Calibri", size: 18, color: SUBC })] }));
          if (ac?.description) acCellChildren.push(new Paragraph({ spacing: { after: 100 }, children: [new TextRun({ text: ac.description, font: "Calibri", size: 20, color: TXT })] }));
          safeJSON(ac?.highlights, []).forEach((hl) =>
            acCellChildren.push(new Paragraph({ spacing: { after: 40 }, children: [new TextRun({ text: "◆ " + hl, font: "Calibri", size: 18, color: "3D5C3D" })] })));

          dayChildren.push(new Table({
            width: { size: 9350, type: WidthType.DXA },
            rows: [new TableRow({ children: [
              new TableCell({
                borders: { top: noBorder, bottom: noBorder, right: noBorder, left: { style: BorderStyle.SINGLE, size: 24, color: GOLD } },
                shading: { fill: ALTROW, type: ShadingType.CLEAR },
                margins: { top: 140, bottom: 140, left: 220, right: 220 },
                children: acCellChildren,
              }),
            ] })],
          }));
          dayChildren.push(new Paragraph({ spacing: { after: 60 } }));

          const acUrls = d.accommodation_images && d.accommodation_images.length ? d.accommodation_images : safeJSON(ac?.images, []).map((i) => i.url);
          const acTable = await imageGrid(acUrls, 2, 250, 150);
          if (acTable) dayChildren.push(acTable);
        }
        dayChildren.push(divider("F0DFC4"));
      }
      dayChildren.push(footerDark());
    }

    /* ══════════════════════════════════════════════
       INCLUSIONS / EXCLUSIONS + PRICING
       ══════════════════════════════════════════════ */
    const backChildren = [];
    if (incl.length || excl.length || pt.length || it.single_supplement || surcharges.length || it.pricing_notes) {
      backChildren.push(pageBreak());
      backChildren.push(darkBar([new Paragraph({ children: [new TextRun({ text: "WHAT'S INCLUDED & PRICING", font: "Calibri", size: 20, color: GOLD, bold: true, characterSpacing: 20 })] })]));
      backChildren.push(new Paragraph({ spacing: { after: 160 } }));

      if (incl.length || excl.length) {
        const inclCell = [new Paragraph({ spacing: { after: 100 }, children: [new TextRun({ text: "✓  INCLUDED", font: "Calibri", size: 20, bold: true, color: GREEN })] })];
        incl.forEach((i) => inclCell.push(new Paragraph({ spacing: { after: 50 }, children: [new TextRun({ text: "✓  " + i, font: "Calibri", size: 19, color: "155724" })] })));
        const exclCell = [new Paragraph({ spacing: { after: 100 }, children: [new TextRun({ text: "✗  NOT INCLUDED", font: "Calibri", size: 20, bold: true, color: RED })] })];
        excl.forEach((i) => exclCell.push(new Paragraph({ spacing: { after: 50 }, children: [new TextRun({ text: "✗  " + i, font: "Calibri", size: 19, color: "721C24" })] })));
        backChildren.push(new Table({
          width: { size: 9350, type: WidthType.DXA },
          rows: [new TableRow({ children: [
            new TableCell({ borders: gridBorders, shading: { fill: LINEN, type: ShadingType.CLEAR }, width: { size: 4675, type: WidthType.DXA }, margins: { top: 160, bottom: 160, left: 200, right: 200 }, children: inclCell.length > 1 ? inclCell : [new Paragraph("")] }),
            new TableCell({ borders: gridBorders, shading: { fill: LINEN, type: ShadingType.CLEAR }, width: { size: 4675, type: WidthType.DXA }, margins: { top: 160, bottom: 160, left: 200, right: 200 }, children: exclCell.length > 1 ? exclCell : [new Paragraph("")] }),
          ] })],
        }));
        backChildren.push(new Paragraph({ spacing: { after: 260 } }));
      }

      if (pt.length) {
        backChildren.push(sectionHdr("Pricing"));
        const headCell = (txt, align) => new TableCell({
          borders: gridBorders,
          shading: { fill: DARK, type: ShadingType.CLEAR },
          margins: { top: 100, bottom: 100, left: 140, right: 140 },
          children: [new Paragraph({ alignment: align || AlignmentType.LEFT, children: [new TextRun({ text: txt, font: "Calibri", size: 18, bold: true, color: WHITE })] })],
        });
        const rows = [new TableRow({ children: [
          headCell("Package"), headCell("Pax", AlignmentType.CENTER),
          headCell("Price/Person (" + cur + ")", AlignmentType.RIGHT),
          headCell("Total (" + cur + ")", AlignmentType.RIGHT),
        ] })];
        pt.forEach((r, i) => {
          const fill = i % 2 === 0 ? ALTROW : WHITE;
          const cell = (txt, align, bold, color) => new TableCell({
            borders: gridBorders, shading: { fill, type: ShadingType.CLEAR },
            margins: { top: 90, bottom: 90, left: 140, right: 140 },
            children: [new Paragraph({ alignment: align || AlignmentType.LEFT, children: [new TextRun({ text: txt, font: "Calibri", size: 19, bold: !!bold, color: color || TXT })] })],
          });
          rows.push(new TableRow({ children: [
            cell(r.package || ""), cell(String(r.pax || 0), AlignmentType.CENTER),
            cell(sym + Number(r.price_per_person || 0).toLocaleString(), AlignmentType.RIGHT),
            cell(sym + Number(r.total || 0).toLocaleString(), AlignmentType.RIGHT, true, DARK),
          ] }));
        });
        backChildren.push(new Table({ width: { size: 9350, type: WidthType.DXA }, columnWidths: [3350, 1250, 2375, 2375], rows }));
        backChildren.push(new Paragraph({ spacing: { after: 140 } }));
      }
      if (it.single_supplement) backChildren.push(para([run("Single Supplement: ", { bold: true }), run(sym + Number(it.single_supplement).toLocaleString())]));
      surcharges.forEach((s) => { if (s.label) backChildren.push(para([run(s.label + ": ", { bold: true }), run(sym + Number(s.amount || 0).toLocaleString())])); });
      if (it.pricing_notes) backChildren.push(para([run(it.pricing_notes, { italics: true, size: 18, color: SUBC })], { spacing: { before: 100 } }));
      backChildren.push(new Paragraph({ spacing: { before: 260 } }));
      backChildren.push(footerDark());
    }

    /* ══════════════════════════════════════════════
       HEADER (logo + gold rule, every page) / FOOTER (page number)
       ══════════════════════════════════════════════ */
    const logoLogos = safeJSON(it.company_logos, []);
    const logoImg = logoLogos.length ? await fetchImg(logoLogos[0].url) : null;
    const headerChildren = [
      logoImg
        ? new Paragraph({ children: [new ImageRun({ data: logoImg.data, type: logoImg.type, transformation: { width: 90, height: 34 } })] })
        : new Paragraph({ children: [new TextRun({ text: "SAFARI ASAP", font: "Calibri", size: 18, bold: true, color: DARK })] }),
      new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: GOLD, space: 3 } }, spacing: { after: 0 } }),
    ];
    const footerChildren = [
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        children: [
          new TextRun({ text: (it.reference_code ? it.reference_code + "  ·  " : ""), font: "Calibri", size: 16, color: SUBC }),
          new TextRun({ children: [PageNumber.CURRENT], font: "Calibri", size: 16, color: SUBC }),
        ],
        spacing: { before: 80 },
      }),
    ];

    const allChildren = [...coverChildren, ...wlChildren, ...dayChildren, ...backChildren];

    const doc = new Document({
      styles: { default: { document: { run: { font: "Calibri", size: 22 } } } },
      background: { color: LINEN },
      sections: [{
        properties: {
          page: {
            size: { width: PAGE_W, height: PAGE_H },
            margin: { top: MARGIN, right: MARGIN, bottom: MARGIN, left: MARGIN },
          },
        },
        headers: { default: new Header({ children: headerChildren }) },
        footers: { default: new Footer({ children: footerChildren }) },
        children: allChildren,
      }],
    });

    const blob = await Packer.toBlob(doc);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const fname = (it.title || "itinerary").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-+/g, "-").slice(0, 40);
    a.download = fname + (lang !== "en" ? "-" + lang : "") + ".docx";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify("Word document downloaded!", "success");
  } catch (err) {
    console.error(err);
    notify("Word export failed: " + err.message, "error");
  }
}
