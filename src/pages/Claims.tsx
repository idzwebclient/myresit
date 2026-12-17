/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useEffect, useState } from "react";
import { CLAIM_CATEGORIES, CLAIMERS } from "../../shared/claims";
import { api, peek, fileUrl, type Me } from "../api";
import { count, dateOf, rmSen, today } from "../format";
import { Icon } from "../icons";
import { Drawer, Empty, Field, PageHead, PhotoField, Search, Select, useToast } from "../ui";

type Claim = {
  id: number;
  claim_date: string;
  category: string;
  amount_sen: number;
  purpose: string;
  receipt_key: string;
  status: "pending" | "approved" | "rejected";
  remark: string;
  created_at: string;
  decided_at: string | null;
  user_id: number;
  claimant: string;
  claimant_role: string;
  branch: string | null;
  state: string | null;
  decided_name: string | null;
  can_decide: number;
  approver: string;
};

const STATUS = {
  pending: { label: "Menunggu", pill: "pill warn" },
  approved: { label: "Lulus", pill: "pill ok" },
  rejected: { label: "Tidak lulus", pill: "pill bad" },
};

const EMPTY = { claim_date: today(), category: "", amount: "", purpose: "", receipt_key: "", branch_id: "" };
const day = (iso: string) => dateOf(`${iso} 00:00:00`);

export default function Claims({ me }: { me: Me }) {
  const [list, setList] = useState<Claim[] | null>(() => peek<Claim[]>("/claims") ?? null);
  const [filter, setFilter] = useState<"mine" | "pending" | "all">("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<Claim | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [remark, setRemark] = useState("");
  const [branches, setBranches] = useState<{ id: number; name: string }[]>([]);
  const toast = useToast();
  const canClaim = (CLAIMERS as readonly string[]).includes(me.user.role);
  const partner = me.user.role === "partner";
  const set = (key: keyof typeof EMPTY) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  async function load() {
    const data = await api<Claim[]>("/claims");
    setList(data);
    return data;
  }

  useEffect(() => {
    load().then((data) => data.some((c) => c.can_decide) && setFilter("mine"));
    if (partner) api<{ id: number; name: string }[]>("/branches").then(setBranches);
  }, []);

  const all = list ?? [];
  const waiting = all.filter((c) => c.can_decide);
  const month = today().slice(0, 7);
  const sum = (rows: Claim[]) => rows.reduce((a, c) => a + c.amount_sen, 0);
  const q = query.trim().toLowerCase();
  const rows = all.filter(
    (c) =>
      (filter === "all" || (filter === "mine" ? c.can_decide : c.status === "pending")) &&
      (!q || `${c.claimant} ${c.category} ${c.purpose} ${c.branch ?? ""}`.toLowerCase().includes(q)),
  );
  const ready = !!form.claim_date && !!form.category && Number(form.amount) > 0 && !!form.purpose.trim() && !!form.receipt_key;

  async function submit() {
    setBusy(true);
    try {
      await api("/claims", { body: form });
      toast("Tuntutan dihantar untuk kelulusan");
      setOpen(false);
      setForm(EMPTY);
      load();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function decide(approve: boolean) {
    setBusy(true);
    try {
      await api(`/claims/${view!.id}/decide`, { body: { approve, remark } });
      toast(approve ? "Tuntutan diluluskan" : "Tuntutan tidak diluluskan");
      close();
      load();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    if (!confirm("Batalkan tuntutan ini?")) return;
    await api(`/claims/${view!.id}`, { method: "DELETE" });
    toast("Tuntutan dibatalkan");
    close();
    load();
  }

  function close() {
    setView(null);
    setRejecting(false);
    setRemark("");
  }

  return (
    <section>
      <PageHead
        title="Tuntutan kos"
        subtitle={canClaim ? "Tuntut kos jumpa client. Diluluskan oleh orang atas anda." : "Semak dan luluskan tuntutan kos"}
        action={
          canClaim && (
            <button className="btn primary" onClick={() => setOpen(true)}>
              <Icon name="plus" size={18} /> Tuntut kos
            </button>
          )
        }
      />

      <div className="report-kpis">
        {[
          me.user.role === "staff"
            ? ["Tuntutan saya menunggu", rmSen(sum(all.filter((c) => c.status === "pending"))), `${count(all.filter((c) => c.status === "pending").length)} tuntutan`]
            : ["Perlu kelulusan anda", rmSen(sum(waiting)), `${count(waiting.length)} tuntutan`],
          ["Diluluskan bulan ini", rmSen(sum(all.filter((c) => c.status === "approved" && c.claim_date.startsWith(month)))), "ikut tarikh kos"],
          ["Tidak lulus bulan ini", rmSen(sum(all.filter((c) => c.status === "rejected" && c.claim_date.startsWith(month)))), `${count(all.filter((c) => c.status === "rejected" && c.claim_date.startsWith(month)).length)} tuntutan`],
        ].map(([label, value, sub]) => (
          <div key={label} className="metal">
            <span className="kpi-label">{label}</span>
            <b className="kpi-value">{value}</b>
            <small className="muted">{sub}</small>
          </div>
        ))}
      </div>

      <div className="toolbar">
        <Search value={query} onChange={setQuery} placeholder="Cari nama, kategori atau tujuan" />
        <div className="chips" role="group" aria-label="Tapis tuntutan">
          {waiting.length > 0 && (
            <button className={filter === "mine" ? "chip on" : "chip"} onClick={() => setFilter("mine")}>
              Perlu kelulusan saya ({count(waiting.length)})
            </button>
          )}
          <button className={filter === "pending" ? "chip on" : "chip"} onClick={() => setFilter("pending")}>
            Menunggu
          </button>
          <button className={filter === "all" ? "chip on" : "chip"} onClick={() => setFilter("all")}>
            Semua
          </button>
        </div>
      </div>

      <div className="card flush">
        {!list ? (
          <p className="muted pad">Memuatkan…</p>
        ) : !rows.length ? (
          <Empty icon="wallet" title="Tiada tuntutan" text={canClaim ? "Tekan Tuntut kos untuk tuntut kos minyak, tol atau parking semasa jumpa client." : "Tiada tuntutan untuk paparan ini."} />
        ) : (
          <div className="table-wrap">
            <table className="table num claim-table">
              <thead>
                <tr>
                  <th>Tarikh</th>
                  <th>Pemohon</th>
                  <th>Kos</th>
                  <th className="r">Jumlah</th>
                  <th className="r">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id} onClick={() => setView(c)} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && setView(c)}>
                    <td className="nowrap">{day(c.claim_date)}</td>
                    <td>
                      <b className="wrap-text">{c.claimant}</b>
                      <small className="sub clip">{c.branch ?? c.state ?? "—"}</small>
                    </td>
                    <td>
                      <b className="wrap-text">{c.category}</b>
                      <small className="sub clip">{c.purpose}</small>
                    </td>
                    <td className="r nowrap">
                      <b>{rmSen(c.amount_sen)}</b>
                    </td>
                    <td className="r">
                      <span className={STATUS[c.status].pill}>{c.can_decide ? "Perlu kelulusan" : STATUS[c.status].label}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {open && (
        <Drawer title="Tuntut kos" subtitle="Satu langkah. Gambar resit wajib." onClose={() => setOpen(false)}>
          <div className="steps">
            <div className="steps-body">
              <div className="grid-2">
                <Field label="Tarikh kos" type="date" value={form.claim_date} onChange={set("claim_date")} />
                <Select label="Kategori" value={form.category} onChange={set("category")} options={CLAIM_CATEGORIES.map((c) => ({ value: c, label: c }))} />
              </div>
              <Field label="Jumlah (RM)" value={form.amount} onChange={set("amount")} inputMode="decimal" placeholder="0.00" />
              <Field label="Tujuan" value={form.purpose} onChange={set("purpose")} placeholder="Contoh: jumpa client Encik Ali di Kulim" />
              {partner && branches.length > 0 && (
                <Select label="Cawangan (pilihan)" value={form.branch_id} onChange={set("branch_id")} placeholder="Tiada cawangan khusus" options={branches.map((b) => ({ value: b.id, label: b.name }))} />
              )}
              <PhotoField label="Gambar resit kos" value={form.receipt_key} onChange={set("receipt_key")} company={me.user.company_id} shot="bill" />
              <p className="muted">Akan diluluskan oleh {me.user.role === "staff" ? "manager cawangan anda" : me.user.role === "manager" ? "partner cawangan anda" : "HQ"}.</p>
            </div>
            <div className="drawer-foot">
              <button type="button" className="btn ghost" onClick={() => setOpen(false)}>
                Batal
              </button>
              <button type="button" className="btn primary" disabled={!ready || busy} onClick={submit}>
                {busy ? "Menghantar…" : "Hantar tuntutan"}
              </button>
            </div>
          </div>
        </Drawer>
      )}

      {view && (
        <Drawer title={`${view.category} · ${rmSen(view.amount_sen)}`} subtitle={`${view.claimant} · ${day(view.claim_date)}`} onClose={close}>
          <div className="steps">
            <div className="steps-body">
              <a className="claim-photo" href={fileUrl(view.receipt_key)} target="_blank" rel="noreferrer">
                <img src={fileUrl(view.receipt_key)} alt="Resit kos" />
              </a>
              <dl className="mini">
                <dt>Status</dt>
                <dd>
                  <span className={STATUS[view.status].pill}>{STATUS[view.status].label}</span>
                </dd>
                <dt>Tujuan</dt>
                <dd>{view.purpose}</dd>
                <dt>Cawangan</dt>
                <dd>{view.branch ?? view.state ?? "—"}</dd>
                <dt>Dihantar</dt>
                <dd>{view.created_at.slice(0, 16)}</dd>
                <dt>{view.status === "pending" ? "Pelulus" : "Diputuskan oleh"}</dt>
                <dd>{view.status === "pending" ? view.approver : `${view.decided_name} · ${view.decided_at?.slice(0, 16)}`}</dd>
              </dl>
              {view.remark && <p className={view.status === "rejected" ? "callout bad" : "callout"}>{view.status === "rejected" ? `Sebab tidak lulus: ${view.remark}` : `Catatan: ${view.remark}`}</p>}
              {rejecting && <Field label="Sebab tidak lulus (wajib)" value={remark} onChange={setRemark} placeholder="Contoh: resit kabur, sila ambil semula" />}
            </div>
            {view.can_decide ? (
              <div className="drawer-foot">
                {rejecting ? (
                  <>
                    <button type="button" className="btn ghost" onClick={() => setRejecting(false)}>
                      Kembali
                    </button>
                    <button type="button" className="btn danger" disabled={!remark.trim() || busy} onClick={() => decide(false)}>
                      Sahkan tidak lulus
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" className="btn ghost" onClick={() => setRejecting(true)}>
                      Tidak lulus
                    </button>
                    <button type="button" className="btn primary" disabled={busy} onClick={() => decide(true)}>
                      <Icon name="check" size={18} /> Luluskan
                    </button>
                  </>
                )}
              </div>
            ) : (
              view.user_id === me.user.id &&
              view.status === "pending" && (
                <div className="drawer-foot">
                  <span />
                  <button type="button" className="btn ghost" onClick={cancel}>
                    Batalkan tuntutan
                  </button>
                </div>
              )
            )}
          </div>
        </Drawer>
      )}
    </section>
  );
}
