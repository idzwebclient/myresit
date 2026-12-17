/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useEffect, useState } from "react";
import { api, type Prices, type Purity, type Settings as Data } from "../api";
import { rmSen } from "../format";
import { Icon } from "../icons";
import { Field, PageHead, Skeleton, useToast } from "../ui";

const METALS = [
  { metal: "emas", label: "Mutu emas", hint: "Contoh: 999.9, 916, Suasa" },
  { metal: "perak", label: "Mutu perak", hint: "Contoh: 999, 925" },
] as const;

export default function Settings({ company }: { company: number }) {
  const [data, setData] = useState<Data | null>(null);
  const [prices, setPrices] = useState<Prices | null>(null);
  const [edit, setEdit] = useState<Record<number, { percent: string; adjust: string }>>({});
  const [upah, setUpah] = useState("");
  const [draft, setDraft] = useState({ emas: "", perak: "" });
  const [rates, setRates] = useState({ rate_gold: "", rate_silver: "" });
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function load() {
    const next = await api<Data>(`/settings?company=${company}`);
    setData(next);
    setEdit(Object.fromEntries(next.purities.map((p) => [p.id, { percent: String(p.percent), adjust: String(p.adjust_sen / 100) }])));
    setUpah(String(next.gold_upah_sen / 100));
    api<Prices>("/settings/prices").then(setPrices, () => setPrices(null));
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

  const change = (id: number, key: "percent" | "adjust", value: string) => setEdit((x) => ({ ...x, [id]: { ...x[id], [key]: value } }));

  const savePurity = (p: Purity) => {
    const row = edit[p.id];
    if (Number(row.percent) === p.percent && Math.round(Number(row.adjust) * 100) === p.adjust_sen) return;
    run(() => api(`/settings/purities/${p.id}`, { method: "PATCH", body: row }), `Mutu ${p.name} disimpan`);
  };

  const saveUpah = () => run(() => api("/settings/upah", { method: "PATCH", body: { upah } }), "Upah disimpan");

  const priceOf = (p: Purity) => {
    const row = edit[p.id];
    const value = Number(row?.percent);
    if (!prices || !(value > 0)) return "—";
    return rmSen(Math.max(0, Math.round((prices.base[p.metal] * value) / 100) + Math.round(Number(row.adjust || 0) * 100)));
  };

  const cell = (p: Purity, key: "percent" | "adjust", label: string) => (
    <input
      aria-label={`${label} ${p.name}`}
      inputMode="decimal"
      value={edit[p.id]?.[key] ?? ""}
      onChange={(e) => change(p.id, key, e.target.value)}
      onBlur={() => savePurity(p)}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
    />
  );

  const remove = (p: Purity) => run(() => api(`/settings/purities/${p.id}`, { method: "DELETE" }), `Mutu ${p.name} dibuang`);

  const saveRates = () => run(() => api("/settings/rates", { method: "PATCH", body: rates }), "Kadar komisen disimpan");

  return (
    <section>
      <PageHead
        title="Tetapan"
        subtitle={
          prices
            ? `Harga pasaran ${prices.updated_at}: emas ${rmSen(prices.market.gold_tael)}/tael (sell), perak ${rmSen(prices.market.silver_gram)}/g (buy)`
            : "Senarai mutu, harga untuk agent dan kadar komisen"
        }
      />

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
                <p className="formula">
                  {metal === "emas" ? "(Harga tael − upah) ÷ 37.8 × % mutu ± pelarasan" : "Harga segram × % mutu ± pelarasan"}
                </p>
                {metal === "emas" && (
                  <form
                    className="add-row"
                    onSubmit={(e) => {
                      e.preventDefault();
                      saveUpah();
                    }}
                  >
                    <Field label="Upah (RM / tael)" value={upah} onChange={setUpah} inputMode="decimal" />
                    <button className="btn" disabled={busy || Number(upah) * 100 === data.gold_upah_sen}>
                      <Icon name="check" size={18} /> Simpan
                    </button>
                  </form>
                )}
                <div className="rows">
                  <div className="row head">
                    <span>Mutu</span>
                    <span className="r">% mutu</span>
                    <span className="r">± RM / g</span>
                    <span className="r">Harga / g</span>
                    <span />
                  </div>
                  {list.map((p) => (
                    <div key={p.id} className="row">
                      <b>{p.name}</b>
                      {cell(p, "percent", "Peratus")}
                      {cell(p, "adjust", "Pelarasan")}
                      <span className="r">{priceOf(p)}</span>
                      <button type="button" className="icon-btn" aria-label={`Buang ${p.name}`} disabled={busy} onClick={() => remove(p)}>
                        <Icon name="close" size={16} />
                      </button>
                    </div>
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
