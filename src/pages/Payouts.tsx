/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useEffect, useState } from "react";
import { api, fileUrl, peek, type Withdrawal } from "../api";
import { count, rmSen } from "../format";
import { Drawer, Empty, Field, PageHead, Skeleton, useToast } from "../ui";
import { STATUS, STATUS_PILL } from "./Earnings";

export default function Payouts({ company }: { company: number }) {
  const [list, setList] = useState<Withdrawal[] | null>(() => peek<Withdrawal[]>(`/wallet/requests?company=${company}`) ?? null);
  const [onlyPending, setOnlyPending] = useState(true);
  const [act, setAct] = useState<{ w: Withdrawal; status: "paid" | "rejected" } | null>(null);
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();

  const load = () => api<Withdrawal[]>(`/wallet/requests?company=${company}`).then(setList);
  useEffect(() => {
    load();
  }, [company]);

  const pending = (list ?? []).filter((w) => w.status === "pending");
  const rows = onlyPending ? pending : (list ?? []);

  function open(w: Withdrawal, status: "paid" | "rejected") {
    setAct({ w, status });
    setReference("");
    setError("");
  }

  async function submit() {
    if (!act) return;
    setBusy(true);
    setError("");
    try {
      await api(`/wallet/requests/${act.w.id}`, { method: "PATCH", body: { status: act.status, reference } });
      toast(act.status === "paid" ? `Bayaran ${rmSen(act.w.amount_sen)} kepada ${act.w.agent} direkod` : "Permohonan ditolak");
      setAct(null);
      load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <PageHead title="Withdraw agent" subtitle={list ? `${count(pending.length)} menunggu · ${rmSen(pending.reduce((a, w) => a + w.amount_sen, 0))}` : "Memuatkan…"} />

      <div className="toolbar">
        <div className="chips" role="group" aria-label="Tapis status">
          <button className={onlyPending ? "chip on" : "chip"} onClick={() => setOnlyPending(true)}>
            Menunggu ({count(pending.length)})
          </button>
          <button className={!onlyPending ? "chip on" : "chip"} onClick={() => setOnlyPending(false)}>
            Semua
          </button>
        </div>
      </div>

      {!list ? (
        <Skeleton />
      ) : !rows.length ? (
        <div className="card">
          <Empty icon="wallet" title={onlyPending ? "Tiada permohonan menunggu" : "Belum ada permohonan"} />
        </div>
      ) : (
        <div className="card flush">
          <table className="table num payout-table">
            <thead>
              <tr>
                <th>Agent</th>
                <th className="hide-sm">Akaun bank</th>
                <th className="r">Jumlah</th>
                <th className="r">Tindakan</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((w) => (
                <tr key={w.id} className="static">
                  <td>
                    <b>{w.agent}</b>
                    <small className="sub">
                      {w.state} · {w.created_at.slice(0, 16)}
                    </small>
                    <small className="sub show-sm mono">
                      {w.bank_name} {w.bank_account}
                    </small>
                    {w.payee_note && <small className="sub payee">{w.payee_note}</small>}
                    {w.proof_key && (
                      <a className="sub" href={fileUrl(w.proof_key)} target="_blank" rel="noreferrer">
                        Lihat dokumen
                      </a>
                    )}
                  </td>
                  <td className="hide-sm">
                    {w.bank_name} <span className="mono">{w.bank_account}</span>
                    <small className="sub">{w.bank_holder}</small>
                  </td>
                  <td className="r">
                    <b>{rmSen(w.amount_sen)}</b>
                  </td>
                  <td className="r">
                    {w.status === "pending" ? (
                      <span className="row-actions">
                        <button className="btn ghost sm" onClick={() => open(w, "rejected")}>
                          Tolak
                        </button>
                        <button className="btn primary sm" onClick={() => open(w, "paid")}>
                          Sudah bayar
                        </button>
                      </span>
                    ) : (
                      <>
                        <span className={STATUS_PILL[w.status]}>{STATUS[w.status]}</span>
                        {w.reference && <small className="sub">{w.reference}</small>}
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {act && (
        <Drawer title={act.status === "paid" ? "Rekod bayaran" : "Tolak permohonan"} subtitle={`${act.w.agent} · ${rmSen(act.w.amount_sen)}`} onClose={() => setAct(null)}>
          <div className="steps">
            <div className="steps-body">
              <dl className="facts">
                <dt>Bank</dt>
                <dd>{act.w.bank_name}</dd>
                <dt>No. akaun</dt>
                <dd className="mono">{act.w.bank_account}</dd>
                <dt>Pemegang</dt>
                <dd>{act.w.bank_holder}</dd>
                <dt>Jumlah</dt>
                <dd>
                  <b>{rmSen(act.w.amount_sen)}</b>
                </dd>
              </dl>
              <Field
                label={act.status === "paid" ? "No. rujukan bayaran" : "Sebab ditolak (pilihan)"}
                value={reference}
                onChange={setReference}
                hint={act.status === "paid" ? "Contoh: no. rujukan transfer bank" : undefined}
              />
            </div>
            {error && <p className="alert">{error}</p>}
            <div className="drawer-foot">
              <button type="button" className="btn ghost" onClick={() => setAct(null)}>
                Batal
              </button>
              <button type="button" className={act.status === "paid" ? "btn primary" : "btn danger"} disabled={busy || (act.status === "paid" && !reference.trim())} onClick={submit}>
                {busy ? "Menyimpan…" : act.status === "paid" ? "Sahkan sudah bayar" : "Tolak permohonan"}
              </button>
            </div>
          </div>
        </Drawer>
      )}
    </section>
  );
}
