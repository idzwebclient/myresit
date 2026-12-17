/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useEffect, useState } from "react";
import { api, peek } from "../api";
import { count, dateOf, grams, rm } from "../format";
import { Icon } from "../icons";
import { Drawer, Empty, Field, PageHead, Search, Skeleton, useToast } from "../ui";

type Customer = { id: number; phone: string; name: string; created_at: string; receipts: number; grams: number; commission: number; last_visit: string | null };

export default function Customers() {
  const [list, setList] = useState<Customer[] | null>(() => peek<Customer[]>("/customers") ?? null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ phone: "", name: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const load = () => api<Customer[]>("/customers").then(setList);

  useEffect(() => {
    load();
  }, []);

  async function submit() {
    setBusy(true);
    setError("");
    try {
      await api("/customers", { body: form });
      toast(`${form.phone} kini customer anda`);
      setOpen(false);
      setForm({ phone: "", name: "" });
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const q = query.trim().toLowerCase();
  const shown = (list ?? []).filter((c) => !q || `${c.name} ${c.phone}`.toLowerCase().includes(q));
  const visited = (list ?? []).filter((c) => c.receipts > 0).length;

  return (
    <section>
      <PageHead
        title="Customer saya"
        subtitle={list ? `${count(list.length)} didaftar · ${count(visited)} sudah datang ke kedai` : "Memuatkan…"}
        action={
          <button className="btn primary" onClick={() => setOpen(true)}>
            <Icon name="plus" size={18} /> Daftar customer
          </button>
        }
      />

      <div className="callout">
        <Icon name="shield" size={18} />
        <p>
          Daftar no. telefon customer <b>sebelum</b> mereka datang ke kedai. Bila staff masukkan no. ini semasa buat resit, sistem terus kenal customer ini milik anda dan komisen masuk ke akaun anda.
        </p>
      </div>

      <div className="toolbar">
        <Search value={query} onChange={setQuery} placeholder="Cari nama atau no. telefon" />
      </div>

      {!list ? (
        <Skeleton />
      ) : !shown.length ? (
        <div className="card">
          <Empty icon="users" title={list.length ? "Tiada padanan" : "Belum ada customer"} text={list.length ? "Cuba carian lain." : "Tekan Daftar customer untuk mula."} />
        </div>
      ) : (
        <div className="card flush">
          <table className="table num">
            <thead>
              <tr>
                <th>Customer</th>
                <th className="r">Resit</th>
                <th className="r hide-sm">Berat</th>
                <th className="r">Komisen</th>
                <th className="hide-sm">Didaftar</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((c) => (
                <tr key={c.id} className="static">
                  <td>
                    <span className="cell-stack">
                      <b>{c.name || "Tiada nama"}</b>
                      <small className="mono">{c.phone}</small>
                    </span>
                  </td>
                  <td className="r">{c.receipts ? count(c.receipts) : <span className="pill">Belum datang</span>}</td>
                  <td className="r hide-sm">{grams(c.grams)}</td>
                  <td className="r">{rm(c.commission)}</td>
                  <td className="hide-sm">{dateOf(c.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {open && (
        <Drawer title="Daftar customer" subtitle="No. telefon yang didaftar dulu jadi milik anda" onClose={() => setOpen(false)}>
          <div className="steps">
            <div className="steps-body">
              <Field label="No. telefon customer" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} inputMode="tel" placeholder="0123456789" autoComplete="off" />
              <Field caps="title" label="Nama (pilihan)" value={form.name} onChange={(v) => setForm({ ...form, name: v })} placeholder="Nama customer" />
              <p className="muted">Kalau no. ini sudah didaftar agent lain, atau customer sudah pernah datang ke kedai tanpa agent, pendaftaran akan ditolak.</p>
            </div>
            {error && <p className="alert">{error}</p>}
            <div className="drawer-foot">
              <button type="button" className="btn ghost" onClick={() => setOpen(false)}>
                Batal
              </button>
              <button type="button" className="btn primary" disabled={!form.phone.trim() || busy} onClick={submit}>
                {busy ? "Mendaftar…" : "Daftar"}
              </button>
            </div>
          </div>
        </Drawer>
      )}
    </section>
  );
}
