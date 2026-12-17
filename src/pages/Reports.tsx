/*! © Trulab Production. Developed by Trulab Studio Division. */
import { type CSSProperties, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { isGlobal } from "../../shared/roles";
import { api, type Company, fileUrl, type Me } from "../api";
import { backup, type ClaimRow, claimsCsv, estimateMb, phoneText, type ReportRow, save, toCsv } from "../export";
import { count, dateOf, grams, rmSen, today } from "../format";
import { Icon } from "../icons";
import ReceiptView from "../ReceiptView";
import { Empty, PageHead, useToast } from "../ui";

type Option = { branches: { id: number; name: string; state: string; partner_id: number | null }[]; people: { id: number; name: string; role: string; state: string | null; branch_id: number | null }[] };
type Group = { label: string; n: number; g: number; paid: number };

const KINDS = [
  { value: "", label: "Semua" },
  { value: "beli", label: "Belian" },
  { value: "pajak", label: "Surat pajak" },
];

const firstOfMonth = () => `${today().slice(0, 8)}01`;

function groupBy(rows: ReportRow[], key: (r: ReportRow) => string | null) {
  const map = new Map<string, Group>();
  for (const r of rows) {
    const label = key(r) ?? "Tiada agent";
    const g = map.get(label) ?? { label, n: 0, g: 0, paid: 0 };
    g.n += 1;
    g.g += r.gold_g + r.silver_g;
    g.paid += r.paid_sen;
    map.set(label, g);
  }
  return [...map.values()].sort((a, b) => b.paid - a.paid);
}

export default function Reports({ me, companies }: { me: Me; companies: Company[] }) {
  const owner = isGlobal(me.user.role);
  const [f, setF] = useState({ company: "", from: firstOfMonth(), to: today(), state: "", branch: "", partner: "", staff: "", agent: "", kind: "" });
  const [options, setOptions] = useState<Option>({ branches: [], people: [] });
  const [rows, setRows] = useState<ReportRow[] | null>(null);
  const [error, setError] = useState("");
  const [video, setVideo] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [printing, setPrinting] = useState<"report" | "receipts" | null>(null);
  const toast = useToast();
  const set = (patch: Partial<typeof f>) => setF((old) => ({ ...old, ...patch }));

  useEffect(() => {
    let live = true;
    api<Option>(`/reports/options?company=${f.company}`).then((data) => live && setOptions(data));
    return () => {
      live = false;
    };
  }, [f.company]);

  useEffect(() => {
    setRows(null);
    setError("");
    let live = true;
    const query = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
    const timer = setTimeout(
      () =>
        api<ReportRow[]>(`/reports/receipts?${query}`).then(
          (data) => live && setRows(data),
          (e: Error) => live && setError(e.message),
        ),
      250,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [f]);

  useEffect(() => {
    if (!printing) return;
    const done = () => {
      document.body.classList.remove("batch");
      setPrinting(null);
    };
    window.addEventListener("afterprint", done, { once: true });
    const images = [...document.querySelectorAll<HTMLImageElement>(".print-batch img")];
    Promise.all(images.map((img) => img.decode().catch(() => undefined))).then(() => {
      document.body.classList.add("batch");
      window.print();
    });
    return () => window.removeEventListener("afterprint", done);
  }, [printing]);

  const states = [...new Set(options.branches.map((b) => b.state))];
  const branches = options.branches.filter((b) => !f.state || b.state === f.state);
  const inScope = (p: Option["people"][number]) => {
    if (f.branch) return p.branch_id === Number(f.branch) || (p.role === "partner" && branches.some((b) => b.id === Number(f.branch) && b.partner_id === p.id));
    return !f.state || p.state === f.state || branches.some((b) => b.id === p.branch_id);
  };
  const partners = options.people.filter((p) => p.role === "partner" && (!f.state || p.state === f.state));
  const staff = options.people.filter((p) => ["staff", "manager", "partner"].includes(p.role) && inScope(p));
  const agents = options.people.filter((p) => p.role === "agent" && (!f.state || p.state === f.state));
  const picked = companies.filter((c) => !f.company || c.id === Number(f.company));
  const agentOn = picked.some((c) => c.features.includes("agent"));

  const all = rows ?? [];
  const list = useMemo(() => all.filter((r) => !r.void_at), [all]);
  const voided = all.length - list.length;
  const totals = useMemo(
    () => ({
      paid: list.reduce((a, r) => a + r.paid_sen, 0),
      redeem: list.reduce((a, r) => a + r.redeem_sen, 0),
      gold: list.reduce((a, r) => a + r.gold_g, 0),
      silver: list.reduce((a, r) => a + r.silver_g, 0),
      commission: list.reduce((a, r) => a + r.commission_sen + r.override_sen, 0),
    }),
    [list],
  );
  const groups: [string, Group[]][] = [
    ["Ikut negeri", groupBy(list, (r) => r.state)],
    ["Ikut cawangan", groupBy(list, (r) => r.branch)],
    ["Ikut staff", groupBy(list, (r) => r.staff)],
    ...(agentOn ? [["Ikut agent", groupBy(list, (r) => r.agent)] as [string, Group[]]] : []),
  ];
  const fee: [string, string] = agentOn ? ["Komisen agent", rmSen(totals.commission)] : ["Purata resit", rmSen(list.length ? Math.round(totals.paid / list.length) : 0)];

  const companyName = owner ? (companies.find((c) => c.id === Number(f.company))?.name ?? "Semua syarikat") : (companies[0]?.name ?? "");
  const scopeLabel = [
    f.state,
    options.branches.find((b) => b.id === Number(f.branch))?.name,
    options.people.find((p) => p.id === Number(f.partner))?.name,
    options.people.find((p) => p.id === Number(f.staff))?.name,
    options.people.find((p) => p.id === Number(f.agent))?.name,
    KINDS.find((k) => k.value === f.kind && k.value)?.label,
  ]
    .filter(Boolean)
    .join(" · ");
  const fileBase = `myresit-${f.from}-hingga-${f.to}`;

  async function claimsFile() {
    try {
      const query = new URLSearchParams(Object.entries(f).filter(([k, v]) => v && !["agent", "kind"].includes(k))).toString();
      const data = await api<ClaimRow[]>(`/reports/claims?${query}`);
      if (!data.length) return toast("Tiada tuntutan kos dalam tempoh ini");
      save(new Blob([claimsCsv(data)], { type: "text/csv;charset=utf-8" }), `myresit-kos-${f.from}-hingga-${f.to}.csv`);
    } catch (e) {
      toast((e as Error).message);
    }
  }

  async function runBackup() {
    setProgress(0);
    try {
      const { blob, missing } = await backup(all, video, owner && !f.company, setProgress);
      save(blob, `${fileBase}.zip`);
      toast(missing ? `Backup dimuat turun tetapi ${missing} fail gagal. Senarai ada dalam ZIP. Cuba backup semula.` : "Backup siap dimuat turun");
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setProgress(null);
    }
  }

  const selects = [
    owner && (
      <select key="company" aria-label="Syarikat" value={f.company} onChange={(e) => set({ company: e.target.value, state: "", branch: "", partner: "", staff: "", agent: "" })}>
        <option value="">Semua syarikat</option>
        {companies.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
    ),
    <select key="state" aria-label="Negeri" value={f.state} onChange={(e) => set({ state: e.target.value, branch: "", partner: "", staff: "", agent: "" })}>
      <option value="">Semua negeri</option>
      {states.map((s) => (
        <option key={s}>{s}</option>
      ))}
    </select>,
    <select key="branch" aria-label="Cawangan" value={f.branch} onChange={(e) => set({ branch: e.target.value, staff: "" })}>
      <option value="">Semua cawangan</option>
      {branches.map((b) => (
        <option key={b.id} value={b.id}>
          {b.name}
        </option>
      ))}
    </select>,
    <select key="partner" aria-label="Partner" value={f.partner} onChange={(e) => set({ partner: e.target.value })}>
      <option value="">Semua partner</option>
      {partners.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      ))}
    </select>,
    <select key="staff" aria-label="Staff" value={f.staff} onChange={(e) => set({ staff: e.target.value })}>
      <option value="">Semua staff</option>
      {staff.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      ))}
    </select>,
    agentOn && (
    <select key="agent" aria-label="Agent" value={f.agent} onChange={(e) => set({ agent: e.target.value })}>
      <option value="">Semua agent</option>
      {agents.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      ))}
    </select>
    ),
  ].filter(Boolean);

  return (
    <section>
      <PageHead title="Laporan & Backup" subtitle="Tapis resit, muat turun CSV, cetak laporan PDF atau backup semua gambar" />

      <div className="filters report-filters">
        <div className="seg" role="group" aria-label="Jenis resit">
          {KINDS.map((k) => (
            <button key={k.value} className={f.kind === k.value ? "on" : ""} onClick={() => set({ kind: k.value })}>
              {k.label}
            </button>
          ))}
        </div>
        <div className="dates">
          <input type="date" aria-label="Dari" value={f.from} max={f.to} onChange={(e) => e.target.value && set({ from: e.target.value })} />
          <span className="muted">hingga</span>
          <input type="date" aria-label="Hingga" value={f.to} min={f.from} max={today()} onChange={(e) => e.target.value && set({ to: e.target.value })} />
        </div>
        <div className="filter-selects" style={{ "--cols": Math.min(selects.length, 3) } as CSSProperties}>
          {selects}
        </div>
      </div>

      {error ? (
        <div className="card notice">{error}</div>
      ) : !rows ? (
        <div className="card">
          <p className="muted">Memuatkan…</p>
        </div>
      ) : !rows.length ? (
        <div className="card">
          <Empty icon="receipt" title="Tiada resit" text="Tiada resit untuk penapis ini. Cuba tukar tarikh atau penapis." />
          <div className="export-actions">
            <button type="button" className="btn ghost" onClick={claimsFile}>
              <Icon name="wallet" size={18} /> CSV tuntutan kos
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="report-kpis">
            {[
              ["Resit", voided ? `${count(list.length)} (+${count(voided)} batal)` : count(list.length)],
              ["Dibayar kepada customer", rmSen(totals.paid)],
              ["Tebus surat pajak", rmSen(totals.redeem)],
              ["Emas", grams(totals.gold)],
              ["Perak", grams(totals.silver)],
              fee,
            ].map(([label, value]) => (
              <div key={label} className="metal">
                <span className="kpi-label">{label}</span>
                <b className="kpi-value">{value}</b>
              </div>
            ))}
          </div>

          <div className="card export-card">
            <div className="card-head">
              <h2>Muat turun</h2>
              <span className="muted">{count(all.length)} resit dipilih{voided ? ` (${count(voided)} batal)` : ""}</span>
            </div>
            <div className="export-actions">
              <button type="button" className="btn ghost" onClick={() => save(new Blob([toCsv(all)], { type: "text/csv;charset=utf-8" }), `${fileBase}.csv`)}>
                <Icon name="receipt" size={18} /> CSV resit
              </button>
              <button type="button" className="btn ghost" onClick={claimsFile}>
                <Icon name="wallet" size={18} /> CSV tuntutan kos
              </button>
              <button type="button" className="btn ghost" onClick={() => setPrinting("report")} disabled={!!printing}>
                <Icon name="print" size={18} /> Laporan PDF
              </button>
              <button type="button" className="btn ghost" onClick={() => setPrinting("receipts")} disabled={!!printing}>
                <Icon name="print" size={18} /> Cetak semua resit
              </button>
              <button type="button" className="btn primary" onClick={runBackup} disabled={progress !== null}>
                <Icon name="shield" size={18} /> {progress !== null ? `Menyediakan ${progress}/${all.length}…` : "Backup ZIP"}
              </button>
            </div>
            <label className="check">
              <input type="checkbox" checked={video} onChange={(e) => setVideo(e.target.checked)} />
              Termasuk video akuan dalam backup (anggaran {estimateMb(all, video)}MB)
            </label>
            <p className="muted">Untuk PDF, pilih "Simpan sebagai PDF" dalam tetingkap cetak. Backup ZIP disusun ikut negeri, cawangan dan no. resit.</p>
          </div>

          <div className="report-groups">
            {groups.map(([title, data]) => (
              <div key={title} className="card flush">
                <div className="card-head">
                  <h2>{title}</h2>
                </div>
                <div className="table-wrap">
                  <table className="table num">
                    <thead>
                      <tr>
                        <th>Nama</th>
                        <th className="r">Resit</th>
                        <th className="r">Berat</th>
                        <th className="r">Dibayar</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.slice(0, 8).map((g) => (
                        <tr key={g.label} className="static">
                          <td className="wrap-text">{g.label}</td>
                          <td className="r">{count(g.n)}</td>
                          <td className="r">{grams(g.g)}</td>
                          <td className="r">{rmSen(g.paid)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {printing &&
        createPortal(
          <div className="print-batch">
            {printing === "receipts" ? (
              all.map((r) => <ReceiptView key={r.id} r={r} media={(kind) => fileUrl(kind === "logo" ? r.logo_key : r[`${kind}_key`])} />)
            ) : (
              <article className="report-doc">
                <style>{"@page { margin: 12mm 10mm; }"}</style>
                <header>
                  <div>
                    <h1>Laporan resit</h1>
                    <p>{companyName}</p>
                  </div>
                  <dl>
                    <dt>Tempoh</dt>
                    <dd>
                      {dateOf(`${f.from} 00:00:00`)} – {dateOf(`${f.to} 00:00:00`)}
                    </dd>
                    <dt>Penapis</dt>
                    <dd>{scopeLabel || "Semua"}</dd>
                    <dt>Dijana</dt>
                    <dd>
                      {new Date().toLocaleString("ms-MY", { timeZone: "Asia/Kuala_Lumpur" })} oleh {me.user.name}
                    </dd>
                  </dl>
                </header>
                <section className="report-sum">
                  {[
                    ["Resit", voided ? `${count(list.length)} (+${count(voided)} batal)` : count(list.length)],
                    ["Dibayar", rmSen(totals.paid)],
                    ["Tebus pajak", rmSen(totals.redeem)],
                    ["Emas", grams(totals.gold)],
                    ["Perak", grams(totals.silver)],
                    fee,
                  ].map(([label, value]) => (
                    <div key={label}>
                      <span>{label}</span>
                      <b>{value}</b>
                    </div>
                  ))}
                </section>
                <section className="report-split">
                  {groups.map(([title, data]) => (
                    <table key={title}>
                      <caption>{title}</caption>
                      <thead>
                        <tr>
                          <th>Nama</th>
                          <th>Resit</th>
                          <th>Berat</th>
                          <th>Dibayar</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.map((g) => (
                          <tr key={g.label}>
                            <td>{g.label}</td>
                            <td>{count(g.n)}</td>
                            <td>{grams(g.g)}</td>
                            <td>{rmSen(g.paid)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ))}
                </section>
                <table className="report-list">
                  <caption>Senarai resit</caption>
                  <thead>
                    <tr>
                      <th>No. resit</th>
                      <th>Tarikh</th>
                      <th>Cawangan</th>
                      <th>Staff</th>
                      <th>Customer</th>
                      <th>Telefon</th>
                      <th>Berat</th>
                      <th>Dibayar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((r) => (
                      <tr key={r.id}>
                        <td>{r.number}</td>
                        <td>{r.created_at.slice(0, 16)}</td>
                        <td>{r.branch}</td>
                        <td>{r.staff}</td>
                        <td>{r.customer}</td>
                        <td>{phoneText(r.phone)}</td>
                        <td>{grams(r.gold_g + r.silver_g)}</td>
                        <td>{rmSen(r.paid_sen)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </article>
            )}
          </div>,
          document.body,
        )}
    </section>
  );
}
