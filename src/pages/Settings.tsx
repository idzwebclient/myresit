/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useEffect, useState } from "react";
import { api, type Purity, type Settings as Data } from "../api";
import { Icon } from "../icons";
import { Field, PageHead, Skeleton, useToast } from "../ui";

const METALS = [
  { metal: "emas", label: "Mutu emas", hint: "Contoh: 999.9, 916, Suasa" },
  { metal: "perak", label: "Mutu perak", hint: "Contoh: 999, 925" },
] as const;

export default function Settings({ company }: { company: number }) {
  const [data, setData] = useState<Data | null>(null);
  const [draft, setDraft] = useState({ emas: "", perak: "" });
  const [rates, setRates] = useState({ rate_gold: "", rate_silver: "" });
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function load() {
    const next = await api<Data>(`/settings?company=${company}`);
    setData(next);
    setRates({ rate_gold: String(next.rate_gold / 100), rate_silver: String(next.rate_silver / 100) });
  }

  useEffect(() => {
    load();
  }, [company]);

  async function run(task: () => Promise<unknown>, message: string) {
    setBusy(true);
    try {
      await task();
      toast(message);
      await load();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const add = (metal: "emas" | "perak") =>
    run(async () => {
      await api("/settings/purities", { body: { metal, name: draft[metal] } });
      setDraft((d) => ({ ...d, [metal]: "" }));
    }, `Mutu ${draft[metal]} ditambah`);

  const remove = (p: Purity) => run(() => api(`/settings/purities/${p.id}`, { method: "DELETE" }), `Mutu ${p.name} dibuang`);

  const saveRates = () => run(() => api("/settings/rates", { method: "PATCH", body: rates }), "Kadar komisen disimpan");

  return (
    <section>
      <PageHead title="Tetapan" subtitle="Senarai mutu untuk borang resit dan kadar komisen agent" />

      {!data ? (
        <Skeleton />
      ) : (
        <div className="settings">
          {METALS.map(({ metal, label, hint }) => {
            const list = data.purities.filter((p) => p.metal === metal);
            return (
              <div key={metal} className="card">
                <div className="card-head">
                  <b>{label}</b>
                  <span className="muted">{list.length} pilihan</span>
                </div>
                <div className="tags">
                  {list.map((p) => (
                    <span key={p.id} className="tag">
                      {p.name}
                      <button type="button" aria-label={`Buang ${p.name}`} disabled={busy} onClick={() => remove(p)}>
                        <Icon name="close" size={14} />
                      </button>
                    </span>
                  ))}
                </div>
                <form
                  className="add-row"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (draft[metal].trim()) add(metal);
                  }}
                >
                  <Field label="Tambah mutu" value={draft[metal]} onChange={(v) => setDraft((d) => ({ ...d, [metal]: v }))} placeholder={hint} />
                  <button className="btn primary" disabled={busy || !draft[metal].trim()}>
                    <Icon name="plus" size={18} /> Tambah
                  </button>
                </form>
              </div>
            );
          })}

          <div className="card">
            <div className="card-head">
              <b>Komisen agent (setiap gram)</b>
            </div>
            <p className="muted">Agent dapat kadar ini untuk setiap gram customer mereka. Agent yang merekrut dapat kadar yang sama untuk customer agent di bawahnya.</p>
            <div className="grid-2">
              <Field label="Emas (RM / g)" value={rates.rate_gold} onChange={(v) => setRates((r) => ({ ...r, rate_gold: v }))} inputMode="decimal" />
              <Field label="Perak (RM / g)" value={rates.rate_silver} onChange={(v) => setRates((r) => ({ ...r, rate_silver: v }))} inputMode="decimal" />
            </div>
            <button className="btn primary" disabled={busy} onClick={saveRates}>
              <Icon name="check" size={18} /> Simpan kadar
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
