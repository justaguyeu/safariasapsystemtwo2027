// @ts-nocheck — ported from the original printInvoice()
import { fmtDate, esc } from "../utils";

const LOGO_URL =
  typeof window !== "undefined" ? window.location.origin + "/logo.jpeg" : "/logo.jpeg";

function escDeep(v) {
  if (typeof v === "string") return esc(v);
  if (Array.isArray(v)) return v.map(escDeep);
  if (v && typeof v === "object")
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, escDeep(x)]));
  return v;
}

export function buildInvoiceHTML(invRaw) {
  const inv = escDeep(invRaw);
  const items = Array.isArray(inv.line_items) ? inv.line_items : [];
  const fmtUSD = (n) =>
    "$" +
    Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2 });

  const rows = items
    .map(
      (r) => `
      <tr>
        <td style="padding:10px 8px;border-bottom:1px solid #eee;vertical-align:top">
          <strong style="display:block">${r.service || ""}</strong>
          <span style="color:#888;font-size:11px">${r.description || ""}</span>
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #eee;text-align:center">${r.num_pax || ""}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #eee">${r.price_per_person ? fmtUSD(r.price_per_person) : "—"}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #eee">${r.supplement ? fmtUSD(r.supplement) : "—"}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #eee;font-weight:600">${fmtUSD(r.total)}</td>
      </tr>`,
    )
    .join("");

  const notesHtml = inv.notes
    ? `
      <div style="margin-top:30px">
        <p style="font-weight:700;margin-bottom:6px">Terms &amp; Conditions:</p>
        <p style="color:#555;font-size:12px;line-height:1.6">${inv.notes}</p>
      </div>
      <div style="margin-top:18px">
        <p style="font-weight:700;margin-bottom:4px">Booking &amp; Payment Terms</p>
        <p style="font-size:12px;color:#555;line-height:1.6">A 50% non-refundable deposit is required at the time of booking with the balance to be paid at least 60 days before the tour begins.</p>
        <p style="font-weight:700;margin:10px 0 4px"><strong>All the payments should be FREE FROM BANK CHARGES</strong></p>
        <p style="font-weight:700;margin-bottom:4px">Cancellation policy:</p>
        <ul style="font-size:12px;color:#555;margin-left:18px;line-height:1.8">
          <li>60 days to 30 days before arrival: 50%</li>
          <li>29 days to 7 days before arrival: 65%</li>
          <li>Within 6 Days: 100%</li>
        </ul>
      </div>
      <div style="margin-top:20px">
        <p style="font-weight:700;font-size:13px">ACCOUNT DETAILS:</p>
        <ul style="font-size:12px;color:#333;margin-left:18px;line-height:1.9">
          <li>BENEFICIARY A/C NAME: <strong>SAFARI ASAP</strong></li>
          <li>BENEFICIARY A/C NUMBER: <strong>3391243759</strong></li>
          <li>ACCOUNT CURRENCY: <strong>USD</strong></li>
          <li>BANK BRANCH: <strong>ARUSHA PAPU</strong></li>
          <li>BENEFICIARY ADDRESS: <strong>GOLIONDOI-SEKEI-ARUSHA, TANZANIA</strong></li>
          <li>SWIFT: <strong>KCBLTZTZ</strong></li>
          <li>BANK ADDRESS: <strong>KCB BANK TANZANIA LIMITED, ALI HASSAN, MWINYI/KAUNDA DRIVE JUNCTION</strong></li>
          <li>BENEFICIARY BANK &amp; ADDERS: <strong>P.O.BOX 804, DAR ES SALAAM, TANZANIA.</strong></li>
        </ul>
      </div>`
    : "";

  const html = `
      <div class="inv-print-wrap" style="max-width:750px;margin:0 auto;padding:30px;font-family:'Montserrat',sans-serif;font-size:12px;color:#333">
        <!-- header -->
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:30px">
          <div>
            <img src="${LOGO_URL}" alt="Safari ASAP" style="height:50px;margin-bottom:10px" onerror="this.style.display='none'"/>
            <p style="font-weight:700;font-size:14px;margin:0">Safari ASAP</p>
            <p style="color:#555;margin:2px 0;font-size:11px">15933 Mianzini, Arusha, Tanzania</p>
            <p style="color:#555;margin:2px 0;font-size:11px">114-643-874</p>
            <p style="color:#555;margin:2px 0;font-size:11px">contact@safariasap.com</p>
            <p style="color:#555;margin:2px 0;font-size:11px">Phone: +255788519851</p>
            <p style="color:#555;margin:2px 0;font-size:11px">http://www.safariasap.com</p>
          </div>
          <div style="text-align:right">
            <p style="font-size:26px;font-weight:300;letter-spacing:2px;margin:0 0 8px;color:#3c2414">${inv.client_name || ""}</p>
            <p style="color:#555;font-size:12px;margin:2px 0">Invoice Number <strong>${inv.invoice_number || ""}</strong></p>
            <p style="color:#555;font-size:12px;margin:2px 0">Invoice Date <strong>${inv.invoice_date ? fmtDate(inv.invoice_date) : ""}</strong></p>
            <p style="color:#555;font-size:12px;margin:2px 0">Due Date <strong>${inv.due_date ? fmtDate(inv.due_date) : ""}</strong></p>
          </div>
        </div>
        <hr style="border:none;border-top:1px solid #ddd;margin-bottom:20px"/>
        <!-- to -->
        <div style="margin-bottom:20px">
          <p style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#aaa;margin-bottom:4px">TO</p>
          <p style="font-weight:600;font-size:13px;margin:0">${inv.client_name || ""}</p>
          <p style="color:#888;font-size:12px;margin:2px 0">${inv.client_email || ""}</p>
        </div>
        <!-- line items table -->
        <table style="width:100%;border-collapse:collapse;margin-bottom:20px">
          <thead>
            <tr style="border-bottom:1px solid #ccc">
              <th style="text-align:left;padding:8px;font-size:11px;color:#888;font-weight:600;text-transform:uppercase;letter-spacing:1px">Service</th>
              <th style="text-align:center;padding:8px;font-size:11px;color:#888;font-weight:600;text-transform:uppercase;letter-spacing:1px">No. of Pax</th>
              <th style="text-align:left;padding:8px;font-size:11px;color:#888;font-weight:600;text-transform:uppercase;letter-spacing:1px">Price/Person</th>
              <th style="text-align:left;padding:8px;font-size:11px;color:#888;font-weight:600;text-transform:uppercase;letter-spacing:1px">Supplement</th>
              <th style="text-align:left;padding:8px;font-size:11px;color:#888;font-weight:600;text-transform:uppercase;letter-spacing:1px">Total</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <!-- totals -->
        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px;margin-bottom:20px">
          <div style="display:flex;gap:40px;padding:6px 0;border-top:1px solid #eee;width:280px;justify-content:space-between">
            <span style="color:#888">Sub Total:</span>
            <span style="font-weight:600">${fmtUSD(inv.subtotal || inv.total_amount)}</span>
          </div>
          ${inv.discount
      ? `<div style="display:flex;gap:40px;padding:6px 0;width:280px;justify-content:space-between">
            <span style="color:#888">Discount:</span>
            <span style="font-weight:600">-${fmtUSD(inv.discount)}</span>
          </div>`
      : ""
    }
          ${inv.tax
      ? `<div style="display:flex;gap:40px;padding:6px 0;width:280px;justify-content:space-between">
            <span style="color:#888">Tax:</span>
            <span style="font-weight:600">${fmtUSD(inv.tax)}</span>
          </div>`
      : ""
    }
          <div style="display:flex;gap:40px;padding:6px 0;border-top:2px solid #333;width:280px;justify-content:space-between">
            <span style="font-weight:700">Total:</span>
            <span style="font-weight:700;font-size:15px">${fmtUSD(inv.total_amount)}</span>
          </div>
          ${inv.amount_paid
      ? `<div style="display:flex;gap:40px;padding:6px 0;width:280px;justify-content:space-between">
            <span style="color:#888">Amount Paid:</span>
            <span style="font-weight:600">${fmtUSD(inv.amount_paid)}</span>
          </div>
          <div style="display:flex;gap:40px;padding:6px 0;border-top:1px dashed #333;width:280px;justify-content:space-between">
            <span style="font-weight:700">Balance Due:</span>
            <span style="font-weight:700;font-size:15px">${fmtUSD(inv.balance_due != null ? inv.balance_due : inv.total_amount - inv.amount_paid)}</span>
          </div>`
      : ""
    }
        </div>
        ${notesHtml}
      </div>`;

  return `<!doctype html><html><head><meta charset="utf-8"/><title>${inv.invoice_number || "Invoice"}</title><link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@300;400;500;600;700&display=swap" rel="stylesheet"/><style>body{margin:0;background:#fff}@page{size:A4;margin:12mm}</style></head><body>${html}</body></html>`;
}

