/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useEffect, useState } from "react";
import { ROLE_LABEL } from "../shared/roles";
import { api, type Company, fileUrl, type Me, type Session } from "./api";
import Branches from "./pages/Branches";
import Companies from "./pages/Companies";
import Login from "./pages/Login";
import Profile from "./pages/Profile";
import Users from "./pages/Users";

type Page = "users" | "branches" | "companies" | "profile";

const TABS: { page: Page; label: string; show: (me: Me) => boolean }[] = [
  { page: "companies", label: "Syarikat", show: (me) => me.user.role === "owner" },
  { page: "branches", label: "Cawangan", show: (me) => ["owner", "hq", "partner"].includes(me.user.role) },
  { page: "users", label: "Pengguna", show: (me) => me.user.role !== "staff" },
  { page: "profile", label: "Profil", show: () => true },
];

const pageFromUrl = () => (location.pathname.slice(1) as Page) || "users";

export default function App() {
  const [me, setMe] = useState<Me | null>(null);
  const [gate, setGate] = useState<"loading" | "login" | "setup" | "in">("loading");
  const [page, setPage] = useState<Page>(pageFromUrl);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [company, setCompany] = useState<number | null>(null);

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

  function go(next: Page) {
    history.pushState(null, "", `/${next}`);
    setPage(next);
  }

  async function logout() {
    await api("/logout", { method: "POST" });
    setMe(null);
    setCompany(null);
    setGate("login");
  }

  if (gate === "loading") return <main className="center muted">Memuatkan…</main>;
  if (gate !== "in" || !me) return <Login setup={gate === "setup"} onDone={boot} />;

  const tabs = TABS.filter((t) => t.show(me));
  const current = tabs.some((t) => t.page === page) ? page : tabs[0].page;
  const brand = me.company ?? companies.find((c) => c.id === company);
  const needsCompany = current === "branches" || current === "users";

  return (
    <div className="shell">
      <header className="top">
        <div className="who">
          {brand?.logo_key ? <img src={fileUrl(brand.logo_key)} alt="" className="logo" /> : <span className="brand">myrisit</span>}
          <span>
            <b>{me.user.name}</b>
            <small>
              {ROLE_LABEL[me.user.role]}
              {me.company ? ` · ${me.company.name}` : ""}
            </small>
          </span>
        </div>
        <button className="ghost" onClick={logout}>
          Keluar
        </button>
      </header>

      <nav className="tabs">
        {tabs.map((t) => (
          <button key={t.page} className={t.page === current ? "on" : ""} onClick={() => go(t.page)}>
            {t.label}
          </button>
        ))}
      </nav>

      <main className="page">
        {me.user.role === "owner" && needsCompany && (
          <label className="field picker">
            <span>Syarikat</span>
            <select value={company ?? ""} onChange={(e) => setCompany(Number(e.target.value))}>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {current === "companies" && <Companies list={companies} reload={boot} />}
        {needsCompany && !company && <p className="muted">Tambah syarikat dahulu di tab Syarikat.</p>}
        {current === "branches" && company && <Branches key={company} me={me} company={company} />}
        {current === "users" && company && <Users key={company} me={me} company={company} />}
        {current === "profile" && <Profile me={me} />}
      </main>
    </div>
  );
}
