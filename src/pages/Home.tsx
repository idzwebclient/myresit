/*! © Trulab Production. Developed by Trulab Studio Division. */
import { type CSSProperties, useEffect, useState } from "react";
import { CREATES, isGlobal, ROLE_LABEL } from "../../shared/roles";
import type { Heir } from "../../shared/heirs";
import { api, peek, type Me, type Stats } from "../api";
import type { Page } from "../App";
import { addDays, count, grams, rm, today } from "../format";
import { Icon } from "../icons";
import TrendChart from "../TrendChart";
import { Empty, PageHead, Skeleton } from "../ui";
import { useFeature } from "../features";

type Period = "today" | "7" | "30" | "month" | "custom";
type Breakdown = "states" | "branches" | "staff";

const PERIODS: { value: Period; label: string }[] = [
  { value: "today", label: "Hari ini" },
  { value: "7", label: "7 hari" },
  { value: "30", label: "30 hari" },
  { value: "month", label: "Bulan ini" },
  { value: "custom", label: "Tarikh" },
];

function range(period: Period, custom: { from: string; to: string }) {
  const now = today();
  if (period === "today") return { from: now, to: now };
  if (period === "7") return { from: addDays(now, -6), to: now };
  if (period === "30") return { from: addDays(now, -29), to: now };
  if (period === "month") return { from: `${now.slice(0, 8)}01`, to: now };
  return custom;
}

const greet = () => {
  const h = new Date().getHours();
  return h < 12 ? "Selamat pagi" : h < 15 ? "Selamat tengah hari" : h < 19 ? "Selamat petang" : "Selamat malam";
};

export default function Home({ me, company, go }: { me: Me; company: number; go: (page: Page, fresh?: boolean) => void }) {
  const role = me.user.role;
  const [period, setPeriod] = useState<Period>("30");
  const [custom, setCustom] = useState({ from: addDays(today(), -29), to: today() });
  const [state, setState] = useState("");
  const [branch, setBranch] = useState("");
  const [staff, setStaff] = useState("");
  const [tab, setTab] = useState<Breakdown>(isGlobal(role) || role === "hq" ? "states" : role === "partner" ? "branches" : "staff");
  const { from, to } = range(period, custom);
  const statsUrl = `/stats?${new URLSearchParams({ company: String(company), from, to, state, branch, staff })}`;
  const [data, setData] = useState<Stats | null>(() => peek<Stats>(statsUrl) ?? null);

  function pickState(value: string) {
    setState(value);
    setBranch("");
    setStaff("");
  }

  function pickBranch(value: string) {
    setBranch(value);
    setStaff("");
  }

  useEffect(() => {
    setData(peek<Stats>(statsUrl) ?? null);
    api<Stats>(statsUrl).then(setData);
  }, [statsUrl]);

  const options = data?.options ?? [];
  const states = [...new Set(options.map((o) => o.state))];
  const branches = [...new Map(options.filter((o) => !state || o.state === state).map((o) => [o.branch_id, o.branch_name])).entries()];
  const staffs = [...new Map(options.filter((o) => (!state || o.state === state) && (!branch || o.branch_id === Number(branch))).map((o) => [o.staff_id, o.staff_name])).entries()];
  const showState = ["owner", "admin", "hq"].includes(role) && states.length > 1;
  const showBranch = ["owner", "admin", "hq", "partner"].includes(role) && branches.length > 1;
  const showStaff = ["owner", "admin", "hq", "partner", "manager"].includes(role) && staffs.length > 1;
  const selects = [showState, showBranch, showStaff].filter(Boolean).length;
  const isAgent = role === "agent";
  const agentOn = useFeature("agent");
  const [noHeir, setNoHeir] = useState(false);
  useEffect(() => {
    if (isAgent) api<Heir[]>("/heirs").then((rows) => setNoHeir(!rows.length));
  }, []);
  const t = data?.totals;

  const average = t && t.count ? t.paid / t.count : 0;
  const side: { label: string; value: string }[] = t
    ? [
        { label: "Resit", value: count(t.count) },
        isAgent ? { label: "Belian customer", value: rm(t.paid) } : { label: "Tebus pajak", value: rm(t.redeem) },
        agentOn && ["owner", "admin", "hq", "partner"].includes(role) ? { label: "Komisen", value: rm(t.commission) } : { label: "Purata resit", value: rm(average) },
      ]
    : [];
  const metals = t
    ? [
        { label: "Emas", value: t.gold },
        { label: "Perak", value: t.silver },
        { label: "Jumlah", value: t.gold + t.silver },
      ]
    : [];

  const tabs: { value: Breakdown; label: string; show: boolean }[] = [
    { value: "states", label: "Negeri", show: ["owner", "admin", "hq"].includes(role) },
    { value: "branches", label: "Cawangan", show: !["staff", "agent"].includes(role) },
    { value: "staff", label: "Staff & manager", show: !["staff", "agent"].includes(role) },
  ];
  const visibleTabs = tabs.filter((x) => x.show);
  const rows = data ? data[tab] : [];

  return (
    <section>
      <PageHead
        title={`${greet()}, ${me.user.name.split(" ")[0]}`}
        subtitle={`${ROLE_LABEL[role]}${me.branch ? ` · ${me.branch.name}` : me.user.state ? ` · ${me.user.state}` : ""}`}
        action={
          role === "agent" ? (
            <button className="btn ghost hide-sm" onClick={() => go("customers")}>
              <Icon name="plus" size={18} /> Daftar customer
            </button>
          ) : CREATES[role].length > 0 && (
            <button className="btn ghost hide-sm" onClick={() => go("users")}>
              <Icon name="plus" size={18} /> Daftar pengguna
            </button>
          )
        }
      />

      {noHeir && (
        <button type="button" className="callout bad heir-nudge" onClick={() => go("profile")}>
          <Icon name="user" size={18} />
          <span>Anda belum isi maklumat waris. Tekan di sini untuk isi di Profil.</span>
          <Icon name="chevron" size={18} />
        </button>
      )}

      {["partner", "manager", "staff"].includes(role) && (
        <button className="make" onClick={() => go("receipts", true)}>
          <span className="make-icon">
            <Icon name="plus" size={26} />
          </span>
          <span>
            <b>Buat resit baru</b>
            <small>Belian emas & perak atau tebus surat pajak · 3 langkah</small>
          </span>
          <Icon name="chevron" size={22} />
        </button>
      )}

      <div className="filters">
        <div className="seg" role="group" aria-label="Tempoh">
          {PERIODS.map((p) => (
            <button key={p.value} className={period === p.value ? "on" : ""} onClick={() => setPeriod(p.value)}>
              {p.label}
            </button>
          ))}
        </div>
        {period === "custom" && (
          <div className="dates">
            <input type="date" aria-label="Dari" value={custom.from} max={custom.to} onChange={(e) => setCustom({ ...custom, from: e.target.value })} />
            <span className="muted">hingga</span>
            <input type="date" aria-label="Hingga" value={custom.to} min={custom.from} onChange={(e) => setCustom({ ...custom, to: e.target.value })} />
          </div>
        )}
        {selects > 0 && (
          <div className="filter-selects" style={{ "--cols": selects } as CSSProperties}>
            {showState && (
              <select aria-label="Negeri" value={state} onChange={(e) => pickState(e.target.value)}>
                <option value="">Semua negeri</option>
                {states.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            )}
            {showBranch && (
              <select aria-label="Cawangan" value={branch} onChange={(e) => pickBranch(e.target.value)}>
                <option value="">Semua cawangan</option>
                {branches.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            )}
            {showStaff && (
              <select aria-label="Staff" value={staff} onChange={(e) => setStaff(e.target.value)}>
                <option value="">Semua staff</option>
                {staffs.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>

      {!data ? (
        <Skeleton rows={5} />
      ) : (
        <>
          <div className="hero">
            <div className="hero-main">
              <span className="hero-label">
                <Icon name="receipt" size={16} />
                {isAgent ? "Komisen saya" : "Jumlah belian"}
              </span>
              <b>{isAgent ? rm(t!.commission) : rm(t!.paid)}</b>
            </div>
            <dl className="hero-side">
              {side.map((x) => (
                <div key={x.label}>
                  <dt>{x.label}</dt>
                  <dd>{x.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="metals">
            {metals.map((m) => (
              <div key={m.label} className="metal">
                <span className="kpi-label">
                  <Icon name="gem" size={16} />
                  {m.label}
                </span>
                <b className="kpi-value">{grams(m.value)}</b>
              </div>
            ))}
          </div>

          <div className="card">
            <div className="card-head">
              <h2>Trend belian harian</h2>
              <span className="muted">{rm(data.totals.paid)}</span>
            </div>
            {data.totals.count ? <TrendChart data={data.trend} from={from} to={to} /> : <Empty icon="receipt" title="Tiada resit dalam tempoh ini" text="Cuba tempoh atau penapis lain." />}
          </div>

          {visibleTabs.length > 0 && data.totals.count > 0 && (
            <div className="card flush">
              <div className="card-head">
                <h2>Pecahan</h2>
                <div className="seg small" role="tablist" aria-label="Pecahan">
                  {visibleTabs.map((x) => (
                    <button key={x.value} role="tab" aria-selected={tab === x.value} className={tab === x.value ? "on" : ""} onClick={() => setTab(x.value)}>
                      {x.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="scroll-x">
                <table className="table num">
                  <thead>
                    <tr>
                      <th>{tab === "states" ? "Negeri" : tab === "branches" ? "Cawangan" : "Nama"}</th>
                      {tab === "branches" && <th>Manager</th>}
                      {tab === "staff" && <th>Cawangan</th>}
                      <th className="r">Resit</th>
                      <th className="r">Belian</th>
                      <th className="r">Emas</th>
                      <th className="r">Perak</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id ?? r.name} className="static">
                        <td>
                          <b>{r.name}</b>
                          {tab === "staff" && r.role && <small className="muted"> · {ROLE_LABEL[r.role]}</small>}
                        </td>
                        {tab === "branches" && <td>{r.manager ?? "—"}</td>}
                        {tab === "staff" && <td>{r.branch}</td>}
                        <td className="r">{count(r.count)}</td>
                        <td className="r">
                          {rm(r.paid)}
                        </td>
                        <td className="r">{grams(r.gold)}</td>
                        <td className="r">{grams(r.silver)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

    </section>
  );
}
