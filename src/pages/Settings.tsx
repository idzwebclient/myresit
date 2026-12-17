/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useEffect, useState } from "react";
import { api, type Prices, type Purity, type Settings as Data } from "../api";
import { rmSen } from "../format";
import { useFeature } from "../features";
import { Icon } from "../icons";
import { PageHead, Skeleton, useToast } from "../ui";

const METALS = [
  { metal: "emas", label: "Emas", formula: "(Harga tael − upah) ÷ 37.8 × % mutu ± pelarasan", hint: "Tambah mutu emas, contoh 950" },
  { metal: "perak", label: "Perak", formula: "Harga segram × % mutu ± pelarasan", hint: "Tambah mutu perak, contoh 800" },
] as const;

type Row = { percent: string; adjust: string };
type Part = "all" | "emas" | "perak" | "rates" | "added";

function Unit({ label, unit, value, onChange, changed }: { label: string; unit: string; value: string; onChange: (v: string) => void; changed?: boolean }) {
  return (
    <label className={changed ? "unit changed" : "unit"}>
      <input aria-label={label} inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} />
      <span>{unit}</span>
    </label>
  );
}

function SaveBar({ count, busy, onCancel, onSave }: { count: number; busy: boolean; onCancel: () => void; onSave: () => void }) {
  return (
    <div className={count ? "save-bar on" : "save-bar"}>
      <span>{count ? `${count} perubahan belum disimpan` : "Tiada perubahan"}</span>
      <button type="button" className="btn ghost" disabled={!count || busy} onClick={onCancel}>
        Batal
      </button>
      <button type="button" className="btn primary" disabled={!count || busy} onClick={onSave}>
        <Icon name="check" size={18} /> {busy ? "Menyimpan…" : "Simpan"}
      </button>
    </div>
  );
}

export default function Settings({ company }: { company: number }) {
  const [data, setData] = useState<Data | null>(null);
  const [prices, setPrices] = useState<Prices | null>(null);
  const [edit, setEdit] = useState<Record<number, Row>>({});
  const [upah, setUpah] = useState("");
  const [rates, setRates] = useState({ rate_gold: "", rate_silver: "" });
  const [draft, setDraft] = useState({ emas: "", perak: "" });
  const [removed, setRemoved] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const agentOn = useFeature("agent");

  async function load(part: Part = "all") {
    const next = await api<Data>(`/settings?company=${company}`);
    const fresh = (p: Purity) => part === "all" || part === p.metal;
    const row = (p: Purity) => ({ percent: String(p.percent), adjust: String(p.adjust_sen / 100) });
    setData(next);
    setEdit((old) => Object.fromEntries(next.purities.map((p) => [p.id, !fresh(p) && old[p.id] ? old[p.id] : row(p)])));
    if (part === "all" || part === "emas") setUpah(String(next.gold_upah_sen / 100));
    if (part === "all" || part === "rates") setRates({ rate_gold: String(next.rate_gold / 100), rate_silver: String(next.rate_silver / 100) });
    setRemoved((r) => (part === "all" ? [] : r.filter((id) => next.purities.some((p) => p.id === id && !fresh(p)))));
    if (part === "all") api<Prices>("/settings/prices").then(setPrices, () => setPrices(null));
  }

  useEffect(() => {
    load();
  }, [company]);

  async function run(task: () => Promise<unknown>, message: string, part: Part) {
    setBusy(true);
    try {
      await task();
      toast(message);
      await load(part);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const sen = (v: string) => Math.round(Number(v) * 100);

  const rowChanged = (p: Purity) => !!edit[p.id] && (Number(edit[p.id].percent) !== p.percent || sen(edit[p.id].adjust) !== p.adjust_sen);
  const upahChanged = !!data && sen(upah) !== data.gold_upah_sen;
  const ratesChanged = !!data && (sen(rates.rate_gold) !== data.rate_gold || sen(rates.rate_silver) !== data.rate_silver);
  const metalChanges = (metal: "emas" | "perak") => {
    const list = data?.purities.filter((p) => p.metal === metal) ?? [];
    return list.filter((p) => removed.includes(p.id) || rowChanged(p)).length + (metal === "emas" && upahChanged ? 1 : 0);
  };
  const anyChange = metalChanges("emas") + metalChanges("perak") > 0 || ratesChanged;

  useEffect(() => {
    if (!anyChange) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [anyChange]);

  const saveMetal = (metal: "emas" | "perak", label: string) =>
    run(async () => {
      for (const p of data!.purities.filter((x) => x.metal === metal)) {
        if (removed.includes(p.id)) await api(`/settings/purities/${p.id}`, { method: "DELETE" });
        else if (rowChanged(p)) await api(`/settings/purities/${p.id}`, { method: "PATCH", body: edit[p.id] });
      }
      if (metal === "emas" && upahChanged) await api("/settings/upah", { method: "PATCH", body: { upah } });
    }, `Tetapan ${label.toLowerCase()} disimpan`, metal);

  const resetMetal = (metal: "emas" | "perak") => {
    const list = data!.purities.filter((p) => p.metal === metal);
    setEdit((x) => ({ ...x, ...Object.fromEntries(list.map((p) => [p.id, { percent: String(p.percent), adjust: String(p.adjust_sen / 100) }])) }));
    setRemoved((r) => r.filter((id) => !list.some((p) => p.id === id)));
    if (metal === "emas") setUpah(String(data!.gold_upah_sen / 100));
  };

  const saveRates = () => run(() => api("/settings/rates", { method: "PATCH", body: rates }), "Komisen disimpan", "rates");

  const add = (metal: "emas" | "perak") =>
    run(async () => {
      await api("/settings/purities", { body: { metal, name: draft[metal] } });
      setDraft((d) => ({ ...d, [metal]: "" }));
    }, `Mutu ${draft[metal]} ditambah`, "added");

  const toggleRemove = (p: Purity) => setRemoved((r) => (r.includes(p.id) ? r.filter((id) => id !== p.id) : [...r, p.id]));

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
      <PageHead title="Tetapan" subtitle={agentOn ? "Harga belian, senarai mutu dan komisen agent" : "Harga belian dan senarai mutu"} />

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
                      <Unit label="Upah RM setahil" unit="RM / tael" value={upah} onChange={setUpah} changed={upahChanged} />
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
                        const gone = removed.includes(p.id);
                        return (
                          <tr key={p.id} className={gone ? "static removed" : "static"}>
                            <td>
                              <b>{p.name}</b>
                            </td>
                            <td data-label="% mutu">
                              <Unit label={`Peratus ${p.name}`} unit="%" value={edit[p.id]?.percent ?? ""} onChange={(v) => change(p.id, "percent", v)} changed={Number(edit[p.id]?.percent) !== p.percent} />
                            </td>
                            <td data-label="Pelarasan ±">
                              <Unit label={`Pelarasan ${p.name}`} unit="RM" value={edit[p.id]?.adjust ?? ""} onChange={(v) => change(p.id, "adjust", v)} changed={sen(edit[p.id]?.adjust ?? "0") !== p.adjust_sen} />
                            </td>
                            <td className="r">{gone ? <span className="pill bad">Akan dibuang</span> : price === null ? <span className="muted">Tidak dipapar</span> : <b>{rmSen(price)}</b>}</td>
                            <td className="end">
                              <button type="button" className="icon-btn" aria-label={gone ? `Batal buang ${p.name}` : `Buang ${p.name}`} disabled={busy} onClick={() => toggleRemove(p)}>
                                <Icon name={gone ? "check" : "close"} size={16} />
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
                <SaveBar count={metalChanges(metal)} busy={busy} onCancel={() => resetMetal(metal)} onSave={() => saveMetal(metal, label)} />
              </div>
            );
          })}

          {agentOn && (
            <div className="card flush">
              <div className="set-head">
                <div>
                  <h2>Komisen agent</h2>
                  <p className="muted">Bayaran kepada agent untuk setiap gram customernya. Bila agent jual barang sendiri, komisen pergi kepada agent yang merekrutnya. Satu jualan, satu komisen.</p>
                </div>
              </div>
              <div className="set-rates">
                <div>
                  <small>Emas</small>
                  <Unit label="Komisen emas" unit="RM / g" value={rates.rate_gold} onChange={(v) => setRates((r) => ({ ...r, rate_gold: v }))} changed={sen(rates.rate_gold) !== data.rate_gold} />
                </div>
                <div>
                  <small>Perak</small>
                  <Unit label="Komisen perak" unit="RM / g" value={rates.rate_silver} onChange={(v) => setRates((r) => ({ ...r, rate_silver: v }))} changed={sen(rates.rate_silver) !== data.rate_silver} />
                </div>
              </div>
              <SaveBar
                count={ratesChanged ? 1 : 0}
                busy={busy}
                onCancel={() => setRates({ rate_gold: String(data.rate_gold / 100), rate_silver: String(data.rate_silver / 100) })}
                onSave={saveRates}
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
