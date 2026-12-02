"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { sb } from "@/lib/supabase";
import {
  ITIN_TABLE, DEST_TABLE, ACCOM_TABLE, GAL_TABLE, INV_TABLE, COST_TABLE,
} from "@/lib/constants";
import type { AdminProfile, CurrentUser, Row, Toast } from "@/lib/types";
import { setExportData, setNotifier } from "@/lib/export/context";

type ConfirmOpts = { title: string; message: string; okLabel?: string };

interface Ctx {
  ready: boolean;
  user: CurrentUser | null;
  isAdmin: boolean;
  itins: Row[]; dests: Row[]; accoms: Row[]; gallery: Row[]; invoices: Row[]; costs: Row[];
  users: AdminProfile[];
  setItins: (f: (p: Row[]) => Row[]) => void;
  setDests: (f: (p: Row[]) => Row[]) => void;
  setAccoms: (f: (p: Row[]) => Row[]) => void;
  setGallery: (f: (p: Row[]) => Row[]) => void;
  loadInvoices: () => Promise<void>;
  loadCosts: () => Promise<void>;
  loadUsers: () => Promise<void>;
  setUsers: (f: (p: AdminProfile[]) => AdminProfile[]) => void;
  creatorName: (id?: string | null) => string;
  toast: (msg: string, type?: Toast["type"]) => void;
  toasts: Toast[];
  confirm: (o: ConfirmOpts) => Promise<boolean>;
  confirmState: (ConfirmOpts & { resolve: (v: boolean) => void }) | null;
  signOut: () => Promise<void>;
  deleteRow: (table: "itin" | "dest" | "accom" | "gal", id: string) => Promise<boolean>;
  ui: UI;
  setUi: (f: (p: UI) => UI) => void;
}
export interface UI {
  itin: { id: string | null } | null;
  dest: { id: string | null } | null;
  accom: { id: string | null; onCreated?: (a: Row) => void } | null;
  exportFor: { itin: Row; format: "pdf" | "docx" } | null;
  invoice: { id: string | null } | null;
  cost: { id: string | null; print?: boolean } | null;
  changePw: boolean;
  newUser: boolean;
  resetUser: string | null;
  search: boolean;
}
const emptyUi: UI = {
  itin: null, dest: null, accom: null, exportFor: null, invoice: null, cost: null,
  changePw: false, newUser: false, resetUser: null, search: false,
};

const AppCtx = createContext<Ctx | null>(null);
export const useApp = () => {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp outside provider");
  return c;
};

export function AppProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [itins, setItinsS] = useState<Row[]>([]);
  const [dests, setDestsS] = useState<Row[]>([]);
  const [accoms, setAccomsS] = useState<Row[]>([]);
  const [gallery, setGalleryS] = useState<Row[]>([]);
  const [invoices, setInvoices] = useState<Row[]>([]);
  const [costs, setCosts] = useState<Row[]>([]);
  const [users, setUsersS] = useState<AdminProfile[]>([]);
  const [userMap, setUserMap] = useState<Record<string, any>>({});
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [confirmState, setConfirmState] = useState<Ctx["confirmState"]>(null);
  const [ui, setUiS] = useState<UI>(emptyUi);
  const tid = useRef(0);

  const isAdmin = user?.role === "super_admin";

  const toast = useCallback((msg: string, type: Toast["type"] = "info") => {
    const id = ++tid.current;
    setToasts((t) => [...t, { id, msg, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const confirm = useCallback(
    (o: ConfirmOpts) =>
      new Promise<boolean>((resolve) =>
        setConfirmState({ ...o, resolve: (v) => { setConfirmState(null); resolve(v); } }),
      ),
    [],
  );

  const signOut = useCallback(async () => {
    await sb.auth.signOut();
    router.replace("/login");
  }, [router]);

  const loadInvoices = useCallback(async () => {
    const { data, error } = await sb.from(INV_TABLE).select("*").order("created_at", { ascending: false });
    if (error) return toast("Error loading invoices: " + error.message, "error");
    setInvoices(data || []);
  }, [toast]);
  const loadCosts = useCallback(async () => {
    const { data, error } = await sb.from(COST_TABLE).select("*").order("created_at", { ascending: false });
    if (error) return toast("Error loading costs: " + error.message, "error");
    setCosts(data || []);
  }, [toast]);
  const loadUsers = useCallback(async () => {
    const { data, error } = await sb
      .from("admin_profiles")
      .select("id, email, username, role, is_active, created_at")
      .order("created_at", { ascending: true });
    if (error) return;
    setUsersS((data || []) as AdminProfile[]);
    setUserMap((m) => {
      const n = { ...m };
      (data || []).forEach((u: any) => (n[u.id] = u));
      return n;
    });
  }, []);

  // boot: session → profile → data
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await sb.auth.getSession();
      if (!data.session) { router.replace("/login"); return; }
      const au = data.session.user;
      const { data: profile } = await sb
        .from("admin_profiles")
        .select("id, email, username, role, is_active")
        .eq("id", au.id)
        .maybeSingle();
      if (profile && (profile as any).is_active === false) {
        await sb.auth.signOut();
        router.replace("/login");
        return;
      }
      const cu: CurrentUser = {
        id: au.id,
        email: au.email || "",
        username: (profile as any)?.username || au.user_metadata?.username || au.email || "",
        role: (profile as any)?.role || "editor",
      };
      if (cancelled) return;
      setUser(cu);
      setUserMap((m) => ({ ...m, [cu.id]: cu }));
      const q = async (table: string, order: string, asc: boolean, set: (d: Row[]) => void, label: string) => {
        const { data: d, error } = await sb.from(table).select("*").order(order, { ascending: asc });
        if (error) toast(label + ": " + error.message, "error");
        else set(d || []);
      };
      await Promise.all([
        q(ITIN_TABLE, "created_at", false, setItinsS, "Itineraries"),
        q(DEST_TABLE, "sort_order", true, setDestsS, "Destinations"),
        q(ACCOM_TABLE, "sort_order", true, setAccomsS, "Accommodations"),
        q(GAL_TABLE, "sort_order", true, setGalleryS, "Gallery"),
        loadInvoices(),
        loadCosts(),
        cu.role === "super_admin" ? loadUsers() : Promise.resolve(),
      ]);
      if (!cancelled) setReady(true);
    })();
    const { data: sub } = sb.auth.onAuthStateChange((ev) => {
      if (ev === "SIGNED_OUT") router.replace("/login");
    });
    return () => { cancelled = true; sub.subscription.unsubscribe(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { setNotifier(toast); }, [toast]);
  useEffect(() => { setExportData({ gallery, accoms }); }, [gallery, accoms]);

  const creatorName = useCallback(
    (id?: string | null) => {
      if (!id) return "—";
      if (user && id === user.id) return "You";
      const u = userMap[id];
      return u ? u.username || u.email || "—" : "—";
    },
    [user, userMap],
  );

  const deleteRow = useCallback(
    async (type: "itin" | "dest" | "accom" | "gal", id: string) => {
      const map = { itin: ITIN_TABLE, dest: DEST_TABLE, accom: ACCOM_TABLE, gal: GAL_TABLE };
      const { error } = await sb.from(map[type]).delete().eq("id", id);
      if (error) { toast("Delete failed: " + error.message, "error"); return false; }
      const rm = (p: Row[]) => p.filter((x) => x.id !== id);
      if (type === "itin") setItinsS(rm);
      if (type === "dest") setDestsS(rm);
      if (type === "accom") setAccomsS(rm);
      if (type === "gal") setGalleryS(rm);
      toast("Deleted.", "success");
      return true;
    },
    [toast],
  );

  const value: Ctx = useMemo(
    () => ({
      ready, user, isAdmin, itins, dests, accoms, gallery, invoices, costs, users,
      setItins: setItinsS, setDests: setDestsS, setAccoms: setAccomsS, setGallery: setGalleryS,
      loadInvoices, loadCosts, loadUsers, setUsers: setUsersS, creatorName, toast, toasts,
      confirm, confirmState, signOut, deleteRow, ui, setUi: setUiS,
    }),
    [ready, user, isAdmin, itins, dests, accoms, gallery, invoices, costs, users, loadInvoices, loadCosts,
      loadUsers, creatorName, toast, toasts, confirm, confirmState, signOut, deleteRow, ui],
  );
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

/** convenience openers */
export function useOpeners() {
  const { setUi } = useApp();
  return useMemo(
    () => ({
      itin: (id: string | null = null) => setUi((u) => ({ ...u, itin: { id } })),
      dest: (id: string | null = null) => setUi((u) => ({ ...u, dest: { id } })),
      accom: (id: string | null = null, onCreated?: (a: Row) => void) => setUi((u) => ({ ...u, accom: { id, onCreated } })),
      exportItin: (itin: Row, format: "pdf" | "docx") => setUi((u) => ({ ...u, exportFor: { itin, format } })),
      invoice: (id: string | null = null) => setUi((u) => ({ ...u, invoice: { id } })),
      cost: (id: string | null = null, print = false) => setUi((u) => ({ ...u, cost: { id, print } })),
      changePw: () => setUi((u) => ({ ...u, changePw: true })),
      newUser: () => setUi((u) => ({ ...u, newUser: true })),
      resetUser: (id: string) => setUi((u) => ({ ...u, resetUser: id })),
      search: () => setUi((u) => ({ ...u, search: true })),
      close: (k: keyof UI) => setUi((u) => ({ ...u, [k]: k === "changePw" || k === "newUser" || k === "search" ? false : null })),
    }),
    [setUi],
  );
}
