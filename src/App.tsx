/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useEffect, useState } from "react";
import { ROLE_LABEL } from "../shared/roles";
import { api, type Company, fileUrl, type Me, type Session } from "./api";
import { Icon, type IconName } from "./icons";
import Branches from "./pages/Branches";
import Companies from "./pages/Companies";
import Customers from "./pages/Customers";
import Home from "./pages/Home";
import Earnings from "./pages/Earnings";
import Login from "./pages/Login";
import Payouts from "./pages/Payouts";
import Profile from "./pages/Profile";
import PriceList from "./pages/PriceList";
import PublicReceipt from "./pages/PublicReceipt";
import Receipts from "./pages/Receipts";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";
import Users from "./pages/Users";
import { Avatar, ToastProvider } from "./ui";

export type Page = "home" | "receipts" | "customers" | "prices" | "earnings" | "payouts" | "settings" | "users" | "branches" | "companies" | "reports" | "profile";

const NAV: { page: Page; label: string; short?: string; icon: IconName; show: (me: Me) => boolean }[] = [
  { page: "home", label: "Utama", icon: "home", show: () => true },
  { page: "receipts", label: "Resit", icon: "receipt", show: () => true },
  { page: "customers", label: "Customer", icon: "user", show: (me) => me.user.role === "agent" },
  { page: "prices", label: "Harga", icon: "gem", show: (me) => me.user.role === "agent" },
  { page: "earnings", label: "Pendapatan", icon: "wallet", show: (me) => me.user.role === "agent" },
  { page: "payouts", label: "Withdraw", icon: "wallet", show: (me) => me.user.role === "hq" },
  { page: "companies", label: "Syarikat", icon: "building", show: (me) => ["owner", "hq"].includes(me.user.role) },
  { page: "branches", label: "Cawangan", icon: "store", show: (me) => !["agent", "staff"].includes(me.user.role) },
  { page: "users", label: "Pengguna", icon: "users", show: (me) => !["staff", "agent"].includes(me.user.role) },
  { page: "users", label: "Agent saya", short: "Agent", icon: "users", show: (me) => me.user.role === "agent" },
  { page: "reports", label: "Laporan & Backup", short: "Laporan", icon: "print", show: (me) => ["owner", "hq"].includes(me.user.role) },
  { page: "settings", label: "Tetapan", icon: "settings", show: (me) => me.user.role === "hq" },
  { page: "profile", label: "Profil", icon: "user", show: () => true },
];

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
  const [gate, setGate] = useState<"loading" | "login" | "setup" | "in">("loading");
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
    setGate("in");
    const list = await api<Company[]>("/companies");
    setCompanies(list);
    setCompany((current) => current ?? signedIn.user.company_id ?? list[0]?.id ?? null);
  }

  useEffect(() => {
    boot();
    const onPop = () => setPage(pageFromUrl());
    addEventListener("popstate", onPop);
    return () => removeEventListener("popstate", onPop);
  }, []);

  function go(next: Page, fresh = false) {
    setStart(fresh);
    history.pushState(null, "", next === "home" ? "/" : `/${next}`);
    setPage(next);
    scrollTo(0, 0);
  }

  async function logout() {
    await api("/logout", { method: "POST" });
    setMe(null);
    setCompany(null);
    setGate("login");
  }

  if (gate === "loading") return <div className="boot" aria-busy="true" />;
  if (gate !== "in" || !me) return <Login setup={gate === "setup"} onDone={boot} />;

  const nav = NAV.filter((n) => n.show(me));
  const tabs = nav.filter((n) => n.page !== "profile");
  const current = nav.some((n) => n.page === page) ? page : "home";
  const brand = me.company ?? companies.find((c) => c.id === company) ?? null;
  const needsCompany = current === "home" || current === "receipts" || current === "branches" || current === "users";
  const title = nav.find((n) => n.page === current)!.label;

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="side-brand">
          {brand?.logo_key ? <img src={fileUrl(brand.logo_key)} alt="" /> : <span className="mark"><Icon name="gem" size={20} /></span>}
          <span>
            <b>{brand?.name ?? "myrisit"}</b>
            <small>{me.user.role === "owner" ? "Konsol Owner" : "Sistem Resit"}</small>
          </span>
        </div>

        {me.user.role === "owner" && companies.length > 0 && (
          <label className="switcher">
            <span className="label">Syarikat aktif</span>
            <select value={company ?? ""} onChange={(e) => setCompany(Number(e.target.value))}>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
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
          <Avatar name={me.user.name} />
          <span>
            <b>{me.user.name}</b>
            <small>{ROLE_LABEL[me.user.role]}</small>
          </span>
          <button className="icon-btn" onClick={logout} aria-label="Log keluar" title="Log keluar">
            <Icon name="logout" />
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
        {me.user.role === "owner" && needsCompany && companies.length > 0 && (
          <label className="switcher mobile-only">
            <span className="label">Syarikat aktif</span>
            <select value={company ?? ""} onChange={(e) => setCompany(Number(e.target.value))}>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {current === "reports" && <Reports me={me} companies={companies} />}
        {current === "companies" && <Companies list={companies} reload={boot} owner={me.user.role === "owner"} />}
        {current === "customers" && <Customers />}
        {current === "prices" && <PriceList />}
        {current === "earnings" && <Earnings me={me} />}
        {current === "payouts" && me.user.company_id && <Payouts company={me.user.company_id} />}
        {current === "settings" && me.user.company_id && <Settings company={me.user.company_id} />}
        {current === "profile" && <Profile me={me} onLogout={logout} />}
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
  );
}
