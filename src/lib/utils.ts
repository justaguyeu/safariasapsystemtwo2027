import { CURRENCY_SYMBOLS } from "./constants";

export function esc(str: unknown): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function safeJSON<T = any>(val: unknown, fallback: T): T {
  if (Array.isArray(val) || (typeof val === "object" && val !== null))
    return val as T;
  try {
    return JSON.parse(val as string) as T;
  } catch {
    return fallback;
  }
}

export function formatPrice(p: number | string, currency?: string): string {
  const sym = CURRENCY_SYMBOLS[currency || "USD"] || "$";
  return sym + Number(p).toLocaleString();
}

export function money(n: number | null | undefined, digits = 2): string {
  return (
    "$" +
    Number(n || 0).toLocaleString("en-US", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    })
  );
}

/** "Sep 01, 2026" — used in tables and exports */
export function fmtDate(d?: string | null): string {
  if (!d) return "—";
  const dt = new Date(d.length <= 10 ? d + "T00:00:00" : d);
  if (isNaN(dt.getTime())) return "—";
  return dt.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

export function genRef(): string {
  const yr = String(new Date().getFullYear()).slice(2);
  return "SA-" + yr + "-" + String(Math.floor(Math.random() * 9000 + 1000));
}

export function costsFmt(n: number): string {
  const r = Math.round(n * 100) / 100;
  return Number.isInteger(r)
    ? r.toLocaleString("en-US")
    : r.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
}

export function cn(...c: (string | false | null | undefined)[]): string {
  return c.filter(Boolean).join(" ");
}
