/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useEffect, useState } from "react";
import { type Heir, RELATIONS } from "../shared/heirs";
import { api } from "./api";
import { rmSen } from "./format";
import { Icon } from "./icons";
import { Field, PhotoField, Select, useToast } from "./ui";

type Wallet = { balance: number; pending: number; active: number; heirs: Heir[] };

const EMPTY = { payee: "", payee_name: "", relation: "", payee_ic: "", bank_name: "", bank_account: "", bank_holder: "", amount: "", reference: "", proof_key: "", note: "" };

export default function PayBalance({ agentId, agentName, company }: { agentId: number; agentName: string; company: number }) {
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();

  const load = () => api<Wallet>(`/wallet/agent/${agentId}`).then(setWallet);
  useEffect(() => {
    setOpen(false);
    load();
  }, [agentId]);

  if (!wallet) return null;
  const set = (key: keyof typeof EMPTY) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  function pick(value: string) {
    const heir = value.startsWith("heir-") ? wallet!.heirs[Number(value.slice(5))] : null;
    setForm((f) => ({
      ...f,
      payee: value,
      payee_name: heir?.name ?? (value === "agent" ? agentName : ""),
      relation: heir?.relation ?? "",
      payee_ic: heir?.ic_no ?? "",
      bank_holder: heir?.name ?? (value === "agent" ? agentName : ""),
    }));
  }

  const toHeir = !!form.payee && form.payee !== "agent";
  const amount = Math.round((Number(form.amount) || 0) * 100);
  const ready =
    !!form.payee &&
    (!toHeir || (!!form.payee_name.trim() && !!form.relation && form.payee_ic.replace(/\D/g, "").length === 12)) &&
    !!form.bank_name.trim() &&
    !!form.bank_account.trim() &&
    !!form.bank_holder.trim() &&
    amount > 0 &&
    amount <= wallet.balance &&
    !!form.reference.trim() &&
    !!form.proof_key;

  async function pay() {
    setBusy(true);
    setError("");
    try {
      await api(`/wallet/agent/${agentId}/pay`, { body: { ...form, payee: toHeir ? "heir" : "agent" } });
      toast(`Bayaran ${rmSen(amount)} direkod`);
      setOpen(false);
      load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="reset">
      <h3>Baki komisen</h3>
      <p className="balance-line">
        <b>{rmSen(wallet.balance)}</b>
        {wallet.pending > 0 && <small className="sub">Termasuk permohonan withdraw menunggu {rmSen(wallet.pending)}. Urus di halaman Withdraw dahulu.</small>}
      </p>
      {wallet.active ? (
        <p className="muted">Agent aktif boleh mohon withdraw sendiri.</p>
      ) : wallet.balance <= 0 ? (
        <p className="muted">Tiada baki untuk dibayar.</p>
      ) : !open ? (
        <button
          type="button"
          className="btn primary"
          onClick={() => {
            setForm({ ...EMPTY, amount: (wallet.balance / 100).toFixed(2) });
            setError("");
            setOpen(true);
          }}
        >
          <Icon name="wallet" size={18} /> Bayar baki
        </button>
      ) : (
        <div className="pay-form">
          <p className="muted">Bayar baki agent tidak aktif kepada dirinya atau waris. Semak dokumen sebelum bayar. Pembahagian pusaka ikut undang-undang atau faraid.</p>
          <Select
            label="Dibayar kepada"
            value={form.payee}
            onChange={pick}
            options={[
              { value: "agent", label: `Agent sendiri (${agentName})` },
              ...wallet.heirs.map((h, i) => ({ value: `heir-${i}`, label: `Waris: ${h.name} (${h.relation})` })),
              { value: "other", label: "Waris lain (tiada dalam senarai)" },
            ]}
          />
          {toHeir && (
            <>
              <Field caps="title" label="Nama penerima" value={form.payee_name} onChange={set("payee_name")} />
              <Select label="Hubungan" value={form.relation} onChange={set("relation")} options={RELATIONS.map((r) => ({ value: r, label: r }))} />
              <Field label="No. IC penerima" value={form.payee_ic} onChange={set("payee_ic")} inputMode="numeric" placeholder="900101-14-5678" />
            </>
          )}
          <Field caps="upper" label="Nama bank" value={form.bank_name} onChange={set("bank_name")} />
          <Field label="No. akaun" value={form.bank_account} onChange={set("bank_account")} inputMode="numeric" />
          <Field caps="upper" label="Nama pemegang akaun" value={form.bank_holder} onChange={set("bank_holder")} />
          <Field label="Jumlah (RM)" value={form.amount} onChange={set("amount")} inputMode="decimal" hint={`Maksimum ${rmSen(wallet.balance)}`} />
          <Field label="No. rujukan bayaran" value={form.reference} onChange={set("reference")} placeholder="Contoh: no. transaksi bank" />
          <PhotoField label={toHeir ? "Gambar dokumen (sijil kematian / surat kuasa tadbir)" : "Gambar slip bayaran"} value={form.proof_key} onChange={set("proof_key")} company={company} shot="bill" />
          <Field label="Catatan (pilihan)" value={form.note} onChange={set("note")} />
          {error && <p className="alert">{error}</p>}
          <div className="row-actions">
            <button type="button" className="btn ghost" onClick={() => setOpen(false)} disabled={busy}>
              Batal
            </button>
            <button type="button" className="btn primary" onClick={pay} disabled={!ready || busy}>
              <Icon name="check" size={18} /> Rekod bayaran
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
