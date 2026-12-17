/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useEffect, useState } from "react";
import { api, type Prices, type Purity, type Settings as Data } from "../api";
import { rmSen } from "../format";
import { Icon } from "../icons";
import { PageHead, Skeleton, useToast } from "../ui";

const METALS = [
  { metal: "emas", label: "Emas", formula: "(Harga tael − upah) ÷ 37.8 × % mutu ± pelarasan", hint: "Tambah mutu emas, contoh 950" },
  { metal: "perak", label: "Perak", formula: "Harga segram × % mutu ± pelarasan", hint: "Tambah mutu perak, contoh 800" },
] as const;

type Row = { percent: string; adjust: string };

function Unit({ label, unit, value, onChange, onSave }: { label: string; unit: string; value: string; onChange: (v: string) => void; onSave: () => void }) {
  return (
    <label className="unit">
      <input
        aria-label={label}
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onSave}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
      <span>{unit}</span>
    </label>
  );
}

export default function Settings({ company }: { company: number }) {
  const [data, setData] = useState<Data | null>(null);
  const [prices, setPrices] = useState<Prices | null>(null);
  const [edit, setEdit] = useState<Record<number, Row>>({});
  const [upah, setUpah] = useState("");
  const [rates, setRates] = useState({ rate_gold: "", rate_silver: "" });
  const [draft, setDraft] = useState({ emas: "", perak: "" });
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function load() {
    const next = await api<Data>(`/settings?company=${company}`);
    setData(next);
    setEdit(Object.fromEntries(next.purities.map((p) => [p.id, { percent: String(p.percent), adjust: String(p.adjust_sen / 100) }])));
    setUpah(String(next.gold_upah_sen / 100));
    setRates({ rate_gold: String(next.rate_gold / 100), rate_silver: String(next.rate_silver / 100) });
    api<Prices>("/settings/prices").then(setPrices, () => setPrices(null));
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

  const sen = (v: string) => Math.round(Number(v) * 100);

  const savePurity = (p: Purity) => {
    const row = edit[p.id];
    if (Number(row.percent) === p.percent && sen(row.adjust) === p.adjust_sen) return;
    run(() => api(`/settings/purities/${p.id}`, { method: "PATCH", body: row }), `${p.name} disimpan`);
  };

  const saveUpah = () => {
    if (data && sen(upah) !== data.gold_upah_sen) run(() => api("/settings/upah", { method: "PATCH", body: { upah } }), "Upah disimpan");
  };

  const saveRates = () => {
    if (data && (sen(rates.rate_gold) !== data.rate_gold || sen(rates.rate_silver) !== data.rate_silver))
      run(() => api("/settings/rates", { method: "PATCH", body: rates }), "Komisen disimpan");
  };

  const add = (metal: "emas" | "perak") =>
    run(async () => {
      await api("/settings/purities", { body: { metal, name: draft[metal] } });
      setDraft((d) => ({ ...d, [metal]: "" }));
    }, `Mutu ${draft[metal]} ditambah`);

  const remove = (p: Purity) => run(() => api(`/settings/purities/${p.id}`, { method: "DELETE" }), `Mutu ${p.name} dibuang`);

  const priceOf = (p: Purity) => {
    const row = edit[p.id];
    const percent = Number(row?.percent);
    if (!prices || !(percent > 0)) return null;
    const base = p.metal === "emas" ? (prices.market.gold_tael - sen(upah)) / 37.8 : prices.market.silver_gram;
    return Math.max(0, Math.round((base * percent) / 100) + sen(row.adjust || "0"));
  };

  const change = (id: number, key: keyof Row, value: string) => setEdit((x) => ({ ...x, [id]: { ...x[id], [key]: value } }));

  return (
    <section>
      <PageHead title="Tetapan" subtitle="Harga belian, senarai mutu dan komisen agent · disimpan automatik" />

      <div className="metals market">
        <div className="metal">
          <span className="kpi-label">
            <Icon name="gem" size={16} /> Emas pasaran · sell
          </span>
          <b className="kpi-value">{prices ? rmSen(prices.market.gold_tael) : "—"}</b>
          <small className="muted">setahil</small>
        </div>
        <div className="metal">
          <span className="kpi-label">
            <Icon name="gem" size={16} /> Perak pasaran · buy
          </span>
          <b className="kpi-value">{prices ? rmSen(prices.market.silver_gram) : "—"}</b>
          <small className="muted">segram</small>
        </div>
        <div className="metal">
          <span className="kpi-label">
            <span className="live-dot" /> Dikemas kini
          </span>
          <b className="kpi-value">{prices?.updated_at.split(" ")[1]?.slice(0, 5) ?? "—"}</b>
          <small className="muted">{prices?.updated_at.split(" ")[0] ?? "Harga pasaran tidak dapat dimuatkan"}</small>
        </div>
      </div>

      {!data ? (
        <Skeleton />
      ) : (
        <div className="settings">
          {METALS.map(({ metal, label, formula, hint }) => {
            const list = data.purities.filter((p) => p.metal === metal);
            return (
              <div key={metal} className="card flush">
                <div className="set-head">
                  <div>
                    <h2>
                      {label} <span className="muted">{list.length} mutu</span>
                    </h2>
                    <p className="formula">{formula}</p>
                  </div>
                  {metal === "emas" && (
                    <div className="set-upah">
                      <small>Upah</small>
                      <Unit label="Upah RM setahil" unit="RM / tael" value={upah} onChange={setUpah} onSave={saveUpah} />
                    </div>
                  )}
                </div>
                <div className="table-wrap">
                  <table className="table num set-table">
                    <thead>
                      <tr>
                        <th>Mutu</th>
                        <th>% mutu</th>
                        <th>Pelarasan ±</th>
                        <th className="r">Harga segram</th>
                        <th aria-label="Buang" />
                      </tr>
                    </thead>
                    <tbody>
                      {list.map((p) => {
                        const price = priceOf(p);
                        return (
                          <tr key={p.id} className="static">
                            <td>
                              <b>{p.name}</b>
                            </td>
                            <td data-label="% mutu">
                              <Unit label={`Peratus ${p.name}`} unit="%" value={edit[p.id]?.percent ?? ""} onChange={(v) => change(p.id, "percent", v)} onSave={() => savePurity(p)} />
                            </td>
                            <td data-label="Pelarasan ±">
                              <Unit label={`Pelarasan ${p.name}`} unit="RM" value={edit[p.id]?.adjust ?? ""} onChange={(v) => change(p.id, "adjust", v)} onSave={() => savePurity(p)} />
                            </td>
                            <td className="r">{price === null ? <span className="muted">Tidak dipapar</span> : <b>{rmSen(price)}</b>}</td>
                            <td className="end">
                              <button type="button" className="icon-btn" aria-label={`Buang ${p.name}`} disabled={busy} onClick={() => remove(p)}>
                                <Icon name="close" size={16} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <form
                  className="set-add"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (draft[metal].trim()) add(metal);
                  }}
                >
                  <input aria-label={hint} placeholder={hint} value={draft[metal]} onChange={(e) => setDraft((d) => ({ ...d, [metal]: e.target.value }))} />
                  <button className="btn" disabled={busy || !draft[metal].trim()}>
                    <Icon name="plus" size={18} /> Tambah
                  </button>
                </form>
              </div>
            );
          })}

          <div className="card flush">
            <div className="set-head">
              <div>
                <h2>Komisen agent</h2>
                <p className="muted">Bayaran kepada agent untuk setiap gram customernya. Perekrut dapat kadar yang sama untuk customer agent di bawahnya.</p>
              </div>
            </div>
            <div className="set-rates">
              <div>
                <small>Emas</small>
                <Unit label="Komisen emas" unit="RM / g" value={rates.rate_gold} onChange={(v) => setRates((r) => ({ ...r, rate_gold: v }))} onSave={saveRates} />
              </div>
              <div>
                <small>Perak</small>
                <Unit label="Komisen perak" unit="RM / g" value={rates.rate_silver} onChange={(v) => setRates((r) => ({ ...r, rate_silver: v }))} onSave={saveRates} />
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
