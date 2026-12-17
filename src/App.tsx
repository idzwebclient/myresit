/*! © Trulab Production. Developed by Trulab Studio Division. */
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { Feature } from "../shared/features";
import { isGlobal, ROLE_LABEL } from "../shared/roles";
import { api, type Company, fileUrl, type Me, type Session, SIGNED_OUT } from "./api";
import { Features } from "./features";
import { Icon, type IconName } from "./icons";
import ChangePassword from "./pages/ChangePassword";
import Home from "./pages/Home";
import Login from "./pages/Login";
import PublicReceipt from "./pages/PublicReceipt";
import Receipts from "./pages/Receipts";
import { Avatar, Skeleton, ToastProvider } from "./ui";

const PAGES = {
  Branches: () => import("./pages/Branches"),
  Claims: () => import("./pages/Claims"),
  Companies: () => import("./pages/Companies"),
  Customers: () => import("./pages/Customers"),
  Earnings: () => import("./pages/Earnings"),
  Payouts: () => import("./pages/Payouts"),
  Profile: () => import("./pages/Profile"),
  PriceList: () => import("./pages/PriceList"),
  Reports: () => import("./pages/Reports"),
  Settings: () => import("./pages/Settings"),
  Users: () => import("./pages/Users"),
};

const Branches = lazy(PAGES.Branches);
const Claims = lazy(PAGES.Claims);
const Companies = lazy(PAGES.Companies);
const Customers = lazy(PAGES.Customers);
const Earnings = lazy(PAGES.Earnings);
const Payouts = lazy(PAGES.Payouts);
const Profile = lazy(PAGES.Profile);
const PriceList = lazy(PAGES.PriceList);
const Reports = lazy(PAGES.Reports);
const Settings = lazy(PAGES.Settings);
const Users = lazy(PAGES.Users);


export type Page = "home" | "receipts" | "customers" | "prices" | "earnings" | "payouts" | "settings" | "users" | "branches" | "companies" | "reports" | "claims" | "profile";

const NAV: { page: Page; label: string; short?: string; icon: IconName; show: (me: Me, has: (f: Feature) => boolean) => boolean }[] = [
  { page: "home", label: "Utama", icon: "home", show: () => true },
  { page: "receipts", label: "Resit", icon: "receipt", show: () => true },
  { page: "customers", label: "Customer", icon: "user", show: (me) => me.user.role === "agent" },
  { page: "prices", label: "Harga", icon: "gem", show: (me) => me.user.role === "agent" },
  { page: "earnings", label: "Pendapatan", icon: "wallet", show: (me) => me.user.role === "agent" },
  { page: "claims", label: "Tuntutan kos", short: "Kos", icon: "wallet", show: (me) => me.user.role !== "agent" },
  { page: "payouts", label: "Withdraw", icon: "wallet", show: (me, has) => me.user.role === "hq" && (has("agent") || !!me.company?.pending_payouts) },
  { page: "companies", label: "Syarikat", icon: "building", show: (me) => ["owner", "admin", "hq"].includes(me.user.role) },
  { page: "branches", label: "Cawangan", icon: "store", show: (me) => !["agent", "staff"].includes(me.user.role) },
  { page: "users", label: "Pengguna", icon: "users", show: (me) => !["staff", "agent"].includes(me.user.role) },
  { page: "users", label: "Agent saya", short: "Agent", icon: "users", show: (me) => me.user.role === "agent" },
  { page: "reports", label: "Laporan & Backup", short: "Laporan", icon: "print", show: (me) => ["owner", "admin", "hq"].includes(me.user.role) },
  { page: "settings", label: "Tetapan", icon: "settings", show: (me) => me.user.role === "hq" },
  { page: "profile", label: "Profil", icon: "user", show: () => true },
];

const PICKED = "company";

const pageFromUrl = () => (location.pathname.slice(1) as Page) || "home";

export default function App() {
  const token = location.pathname.match(/^\/r\/([a-f0-9]{32})$/)?.[1];
  if (token) return <PublicReceipt token={token} />;
  return (
    <ToastProvider>
      <Shell />
    </ToastProvider>
  );
}

function Shell() {
  const [me, setMe] = useState<Me | null>(null);
  const [gate, setGate] = useState<"loading" | "login" | "setup" | "change" | "in">("loading");
  const [page, setPage] = useState<Page>(pageFromUrl);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [company, setCompany] = useState<number | null>(null);
  const [start, setStart] = useState(false);

  async function boot() {
    const data = await api<Session>("/me");
    if (!data.user) {
      const { needed } = await api<{ needed: boolean }>("/setup");
      return setGate(needed ? "setup" : "login");
    }
    const signedIn = data as Me;
    setMe(signedIn);
    if (signedIn.user.must_change) return setGate("change");
    setGate("in");
    if (signedIn.user.company_id) setCompany((current) => current ?? signedIn.user.company_id);
    const list = await api<Company[]>("/companies");
    setCompanies(list);
    const saved = Number(localStorage.getItem(PICKED));
    setCompany((current) => list.find((c) => c.id === current)?.id ?? signedIn.user.company_id ?? list.find((c) => c.id === saved)?.id ?? list[0]?.id ?? null);
  }

  useEffect(() => {
    boot();
    const onPop = () => setPage(pageFromUrl());
    const onSignedOut = () => {
      setMe(null);
      setGate("login");
    };
    addEventListener("popstate", onPop);
    addEventListener(SIGNED_OUT, onSignedOut);
    return () => {
      removeEventListener("popstate", onPop);
      removeEventListener(SIGNED_OUT, onSignedOut);
    };
  }, []);

  function go(next: Page, fresh = false) {
    setStart(fresh);
    history.pushState(null, "", next === "home" ? "/" : `/${next}`);
    setPage(next);
    scrollTo(0, 0);
  }

  function pick(id: number) {
    localStorage.setItem(PICKED, String(id));
    setCompany(id);
  }

  async function logout() {
    await api("/logout", { method: "POST" });
    sessionStorage.clear();
    setMe(null);
    setCompany(null);
    setGate("login");
  }

  useEffect(() => {
    if (gate !== "in") return;
    const timer = setTimeout(() => Object.values(PAGES).forEach((load) => load()), 1500);
    return () => clearTimeout(timer);
  }, [gate]);

  if (gate === "loading") return <div className="boot" aria-busy="true" />;
  if (gate === "change" && me) return <ChangePassword me={me} onDone={boot} onLogout={logout} />;
  if (gate !== "in" || !me) return <Login setup={gate === "setup"} onDone={boot} />;

  const global = isGlobal(me.user.role);
  const features = (global ? companies.find((c) => c.id === company)?.features : me.company?.features) ?? [];
  const nav = NAV.filter((n) => n.show(me, (f) => features.includes(f)));
  const tabs = nav.filter((n) => n.page !== "profile");
  const current = nav.some((n) => n.page === page) ? page : "home";
  const brand = me.company ?? companies.find((c) => c.id === company) ?? null;
  const needsCompany = current === "home" || current === "receipts" || current === "branches" || current === "users";
  const title = nav.find((n) => n.page === current)!.label;

  return (
    <Features value={features}>
    <div className="app">
      <aside className="sidebar">
        {global ? (
          <CompanySwitcher companies={companies} value={company} onChange={pick} />
        ) : (
          <div className="side-brand">
            {brand?.logo_key ? <img src={fileUrl(brand.logo_key)} alt="" /> : <span className="mark"><Icon name="gem" size={20} /></span>}
            <span>
              <b>{brand?.name ?? "myresit"}</b>
              <small>Sistem Resit</small>
            </span>
          </div>
        )}

        <nav className="side-nav" aria-label="Menu utama">
          {nav.map((n) => (
            <button key={n.page} className={n.page === current ? "on" : ""} aria-current={n.page === current ? "page" : undefined} onClick={() => go(n.page)}>
              <Icon name={n.icon} />
              {n.label}
            </button>
          ))}
        </nav>

        <div className="side-user">
          <div className="side-who">
            <Avatar name={me.user.name} src={me.user.photo_key} />
            <span>
              <b>{me.user.name}</b>
              <small>{ROLE_LABEL[me.user.role]}</small>
            </span>
          </div>
          <button type="button" className="side-logout" onClick={logout}>
            <Icon name="logout" size={18} /> Log keluar
          </button>
        </div>
      </aside>

      <header className="topbar">
        <div className="topbar-brand">
          {brand?.logo_key ? <img src={fileUrl(brand.logo_key)} alt="" /> : <span className="mark"><Icon name="gem" size={20} /></span>}
          <b>{title}</b>
        </div>
        <button type="button" className="role-chip" aria-label="Buka profil" onClick={() => go("profile")}>
          {ROLE_LABEL[me.user.role]}
        </button>
      </header>

      <main className="main">
        {global && needsCompany && companies.length > 0 && (
          <div className="mobile-only">
            <CompanySwitcher companies={companies} value={company} onChange={pick} light />
          </div>
        )}
        <Suspense fallback={<Skeleton />}>
          {current === "claims" && <Claims me={me} />}
          {current === "reports" && <Reports me={me} companies={companies} />}
          {current === "companies" && <Companies list={companies} reload={boot} global={global} owner={me.user.role === "owner"} />}
          {current === "customers" && <Customers />}
          {current === "prices" && <PriceList />}
          {current === "earnings" && <Earnings me={me} />}
          {current === "payouts" && me.user.company_id && <Payouts company={me.user.company_id} />}
          {current === "settings" && me.user.company_id && <Settings company={me.user.company_id} />}
          {current === "profile" && <Profile me={me} onLogout={logout} onChanged={boot} />}
          {needsCompany && !company && (
            <div className="card notice">
              <b>Belum ada syarikat</b>
              <p className="muted">Tambah syarikat pertama untuk mula daftar cawangan dan pengguna.</p>
              <button className="btn primary" onClick={() => go("companies")}>
                <Icon name="plus" size={18} /> Tambah syarikat
              </button>
            </div>
          )}
          {company && current === "home" && <Home key={company} me={me} company={company} go={go} />}
          {company && current === "receipts" && <Receipts key={`${company}-${start}`} me={me} company={company} start={start} />}
          {company && current === "branches" && <Branches key={company} me={me} company={company} />}
          {company && current === "users" && <Users key={company} me={me} company={company} />}
        </Suspense>
      </main>

      <nav className="tabbar" aria-label="Menu bawah">
        {tabs.map((n) => (
          <button key={n.page} className={n.page === current ? "on" : ""} aria-current={n.page === current ? "page" : undefined} onClick={() => go(n.page)}>
            <Icon name={n.icon} size={22} />
            <span>{n.short ?? n.label}</span>
          </button>
        ))}
      </nav>
    </div>
    </Features>
  );
}

function CompanySwitcher({ companies, value, onChange, light = false }: { companies: Company[]; value: number | null; onChange: (id: number) => void; light?: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const active = companies.find((c) => c.id === value) ?? null;
  const many = companies.length > 1;

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) && setOpen(false);
    addEventListener("pointerdown", close);
    addEventListener("keydown", close);
    return () => {
      removeEventListener("pointerdown", close);
      removeEventListener("keydown", close);
    };
  }, [open]);

  const logo = (c: Company | null) => (c?.logo_key ? <img src={fileUrl(c.logo_key)} alt="" /> : <span className="mark"><Icon name="gem" size={18} /></span>);

  return (
    <div ref={box} className={`co-switch${light ? " light" : ""}${open ? " open" : ""}`}>
      <button type="button" className="co-current" disabled={!many} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)}>
        {logo(active)}
        <span>
          <b>{active?.name ?? "Pilih syarikat"}</b>
          <small>{many ? `Konsol utama · ${companies.length} syarikat` : "Konsol utama"}</small>
        </span>
        {many && <Icon name="chevron" size={16} />}
      </button>
      {open && (
        <ul className="co-list" role="listbox" aria-label="Pilih syarikat">
          {companies.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                role="option"
                aria-selected={c.id === value}
                className={c.id === value ? "on" : ""}
                onClick={() => {
                  onChange(c.id);
                  setOpen(false);
                }}
              >
                {logo(c)}
                <span>
                  <b>{c.name}</b>
                  <small>
                    Kod {c.code}
                    {!c.active && " · Digantung"}
                  </small>
                </span>
                {c.id === value && <Icon name="check" size={16} />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
