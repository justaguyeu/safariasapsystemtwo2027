"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Search, Plus, KeyRound, LogOut, Loader2 } from "@/components/icons";
import { useApp, useOpeners } from "@/context/AppContext";
import { cn } from "@/lib/utils";
import ModalHost from "./ModalHost";

const NAV = [
  { href: "/dashboard", label: "Home" },
  { href: "/itineraries", label: "Itineraries", key: "itins" },
  { href: "/destinations", label: "Destinations", key: "dests" },
  { href: "/gallery", label: "Gallery", key: "gallery" },
  { href: "/accommodations", label: "Stays", key: "accoms" },
  { href: "/invoices", label: "Invoices", key: "invoices" },
  { href: "/costs", label: "Costs", key: "costs" },
  { href: "/users", label: "Users", admin: true, key: "users" },
] as const;

export default function Shell({ children }: { children: ReactNode }) {
  const app = useApp();
  const open = useOpeners();
  const path = usePathname();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [plus, setPlus] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const click = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) { setMenu(false); setPlus(false); }
    };
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); open.search(); }
    };
    window.addEventListener("mousedown", click);
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("mousedown", click); window.removeEventListener("keydown", key); };
  }, [open]);

  // editors cannot see the Users page
  useEffect(() => {
    if (app.ready && !app.isAdmin && path.startsWith("/users")) router.replace("/dashboard");
  }, [app.ready, app.isAdmin, path, router]);

  const counts: Record<string, number> = {
    itins: app.itins.length, dests: app.dests.length, gallery: app.gallery.length,
    accoms: app.accoms.length, invoices: app.invoices.length, costs: app.costs.length, users: app.users.length,
  };
  const initials = useMemo(() => (app.user?.username || "?").slice(0, 2).toUpperCase(), [app.user]);

  if (!app.ready)
    return <div className="loader"><Loader2 className="spin" size={30} /></div>;

  return (
    <div className="app-wrap">
      <div className="shell">
        <header className="topbar">
          <Link href="/dashboard" className="brand"><img src="/logo.png" alt="Safari ASAP" /></Link>
          <nav className="nav">
            {NAV.filter((n) => !("admin" in n && n.admin) || app.isAdmin).map((n) => (
              <Link key={n.href} href={n.href} className={cn(path.startsWith(n.href) && "active")}>
                {n.label}{"key" in n && n.key && <span className="count">{counts[n.key]}</span>}
              </Link>
            ))}
          </nav>
          <div className="top-actions" ref={menuRef}>
            <button className="round-btn" onClick={open.search} title="Search (Ctrl/⌘ K)"><Search size={17} /></button>
            <div style={{ position: "relative" }}>
              <button className="round-btn" onClick={() => { setPlus(!plus); setMenu(false); }} title="Create new"><Plus size={18} /></button>
              {plus && (
                <div className="menu">
                  {[
                    ["New itinerary", () => open.itin(null)],
                    ["New destination", () => open.dest(null)],
                    ["New accommodation", () => open.accom(null)],
                    ["New invoice", () => open.invoice(null)],
                    ["New cost estimate", () => open.cost(null)],
                  ].map(([l, f]) => (
                    <button key={l as string} onClick={() => { setPlus(false); (f as () => void)(); }}>{l as string}</button>
                  ))}
                </div>
              )}
            </div>
            <div style={{ position: "relative" }}>
              <button className="avatar" onClick={() => { setMenu(!menu); setPlus(false); }}>{initials}</button>
              {menu && (
                <div className="menu">
                  <div className="who"><b>{app.user?.username}</b><span>{app.user?.email} · {app.isAdmin ? "Super admin" : "Editor"}</span></div>
                  <button onClick={() => { setMenu(false); open.changePw(); }}><KeyRound size={15} />Change password</button>
                  <button onClick={app.signOut}><LogOut size={15} />Sign out</button>
                </div>
              )}
            </div>
          </div>
        </header>
        {children}
      </div>
      <ModalHost />
      <div className="toast-stack">
        {app.toasts.map((t) => <div key={t.id} className={cn("toast", t.type)}>{t.msg}</div>)}
      </div>
    </div>
  );
}
