/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useEffect, useState } from "react";
import { api, peek, type Me, type Wallet } from "../api";
import { count, grams, rm } from "../format";
import { Icon } from "../icons";
import { Drawer, Empty, Field, PageHead, Skeleton, useToast } from "../ui";

export const STATUS = { pending: "Dalam proses", paid: "Sudah dibayar", rejected: "Ditolak" } as const;
export const STATUS_PILL = { pending: "pill warn", paid: "pill ok", rejected: "pill bad" } as const;

export default function Earnings({ me }: { me: Me }) {
  const [data, setData] = useState<Wallet | null>(() => peek<Wallet>("/wallet") ?? null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ amount: "", bank_name: "", bank_account: "", bank_holder: me.user.name });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const load = () => api<Wallet>("/wallet").then(setData);
  useEffect(() => {
    load();
  }, []);

  const amount = Math.round((Number(form.amount) || 0) * 100);
  const ready = !!data && amount >= 1000 && amount <= data.balance && !!form.bank_name.trim() && !!form.bank_account.trim() && !!form.bank_holder.trim();

  async function submit() {
    setBusy(true);
    setError("");
    try {
      await api("/wallet/withdraw", { body: form });
      toast("Permohonan withdraw dihantar kepada HQ");
      setOpen(false);
      setForm({ ...form, amount: "" });
      load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <PageHead
        title="Pendapatan"
        subtitle="Komisen customer anda dan agent di bawah anda"
        action={
          data && (
            <button className="btn primary" disabled={data.balance < 1000} onClick={() => setOpen(true)}>
              <Icon name="wallet" size={18} /> Withdraw
            </button>
          )
        }
      />

      {!data ? (
        <Skeleton />
      ) : (
        <>
          <div className="hero">
            <div className="hero-main">
              <span className="hero-label">
                <Icon name="wallet" size={16} /> Baki boleh withdraw
              </span>
              <b>{rm(data.balance)}</b>
            </div>
            <dl className="hero-side">
              <div>
                <dt>Pendapatan</dt>
                <dd>{rm(data.income)}</dd>
              </div>
              <div>
                <dt>Diproses</dt>
                <dd>{rm(data.pending)}</dd>
              </div>
              <div>
                <dt>Dibayar</dt>
                <dd>{rm(data.paid)}</dd>
              </div>
            </dl>
          </div>

          <div className="metals">
            {[
              { label: "Emas", value: data.gold },
              { label: "Perak", value: data.silver },
              { label: "Jumlah", value: data.gold + data.silver },
            ].map((m) => (
              <div key={m.label} className="metal">
                <span className="kpi-label">
                  <Icon name="gem" size={14} /> {m.label}
                </span>
                <span className="kpi-value">{grams(m.value)}</span>
              </div>
            ))}
          </div>

          <div className="split">
            <div className="card">
              <span className="kpi-label">Komisen customer sendiri</span>
              <span className="kpi-value">{rm(data.own)}</span>
              <small className="sub">{count(data.count)} resit</small>
            </div>
            <div className="card">
              <span className="kpi-label">Komisen agent bawah</span>
              <span className="kpi-value">{rm(data.team)}</span>
              <small className="sub">{grams(data.team_g)} daripada {count(data.downline.length)} agent</small>
            </div>
          </div>

          {data.downline.length > 0 && (
            <div className="card flush">
              <div className="card-head">
                <h2>Agent di bawah anda</h2>
              </div>
              <table className="table num">
                <thead>
                  <tr>
                    <th>Agent</th>
                    <th className="r">Resit</th>
                    <th className="r">Berat</th>
                    <th className="r">Komisen anda</th>
                  </tr>
                </thead>
                <tbody>
                  {data.downline.map((d) => (
                    <tr key={d.id} className="static">
                      <td>
                        <b>{d.name}</b>
                        <small className="sub mono">{d.phone}</small>
                      </td>
                      <td className="r">{count(d.count)}</td>
                      <td className="r">{grams(d.grams)}</td>
                      <td className="r">{rm(d.earned)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="card flush">
            <div className="card-head">
              <h2>Sejarah withdraw</h2>
            </div>
            {!data.history.length ? (
              <Empty icon="wallet" title="Belum ada withdraw" text="Tekan Withdraw untuk mohon bayaran daripada HQ." />
            ) : (
              <table className="table num">
                <thead>
                  <tr>
                    <th>Tarikh</th>
                    <th className="hide-sm">Akaun</th>
                    <th>Status</th>
                    <th className="r">Jumlah</th>
                  </tr>
                </thead>
                <tbody>
                  {data.history.map((w) => (
                    <tr key={w.id} className="static">
                      <td>
                        {w.created_at.slice(0, 16)}
                        {w.reference && <small className="sub">{w.reference}</small>}
                      </td>
                      <td className="hide-sm">
                        {w.bank_name} <span className="mono">{w.bank_account}</span>
                      </td>
                      <td>
                        <span className={STATUS_PILL[w.status]}>{STATUS[w.status]}</span>
                      </td>
                      <td className="r">
                        <b>{rm(w.amount_sen)}</b>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {open && data && (
        <Drawer title="Mohon withdraw" subtitle={`Baki ${rm(data.balance)}`} onClose={() => setOpen(false)}>
          <div className="steps">
            <div className="steps-body">
              <Field label="Jumlah (RM)" value={form.amount} onChange={set("amount")} inputMode="decimal" hint="Minimum RM10" />
              <button type="button" className="link" onClick={() => set("amount")(String(data.balance / 100))}>
                Keluarkan semua baki ({rm(data.balance)})
              </button>
              <Field caps="title" label="Nama bank" value={form.bank_name} onChange={set("bank_name")} placeholder="Maybank" />
              <Field label="No. akaun" value={form.bank_account} onChange={set("bank_account")} inputMode="numeric" />
              <Field caps="title" label="Nama pemegang akaun" value={form.bank_holder} onChange={set("bank_holder")} />
              <p className="muted">HQ akan semak dan bayar ke akaun ini. Status boleh dilihat dalam Sejarah withdraw.</p>
            </div>
            {error && <p className="alert">{error}</p>}
            <div className="drawer-foot">
              <button type="button" className="btn ghost" onClick={() => setOpen(false)}>
                Batal
              </button>
              <button type="button" className="btn primary" disabled={!ready || busy} onClick={submit}>
                {busy ? "Menghantar…" : "Hantar permohonan"}
              </button>
            </div>
          </div>
        </Drawer>
      )}
    </section>
  );
}
