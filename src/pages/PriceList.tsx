/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useEffect, useState } from "react";
import { api, type Prices } from "../api";
import { rmSen } from "../format";
import { Icon } from "../icons";
import { Empty, PageHead, Skeleton } from "../ui";

const GROUPS = [
  { metal: "emas", label: "Emas" },
  { metal: "perak", label: "Perak" },
] as const;

export default function PriceList() {
  const [data, setData] = useState<Prices | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = () =>
      api<Prices>("/settings/prices").then(
        (next) => {
          setData(next);
          setError("");
        },
        (e) => setError(e.message),
      );
    load();
    const timer = setInterval(load, 60_000);
    return () => clearInterval(timer);
  }, []);

  return (
    <section>
      <PageHead title="Harga hari ini" subtitle={data ? `Dikemas kini ${data.updated_at} · dimuat semula setiap minit` : "Memuatkan…"} />
      {error && <p className="alert">{error}</p>}
      {!data ? (
        !error && <Skeleton />
      ) : !data.list.length ? (
        <div className="card">
          <Empty icon="gem" title="Belum ada harga" text="HQ belum tetapkan harga untuk mutu emas dan perak." />
        </div>
      ) : (
        <div className="prices">
          {GROUPS.map(({ metal, label }) => {
            const list = data.list.filter((p) => p.metal === metal);
            if (!list.length) return null;
            return (
              <div key={metal} className="card flush">
                <div className="card-head">
                  <b>
                    <Icon name="gem" size={16} /> {label}
                  </b>
                </div>
                <table className="table num">
                  <thead>
                    <tr>
                      <th>Mutu</th>
                      <th className="r">Segram</th>
                      {metal === "emas" && <th className="r">Setahil (37.8 g)</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((p) => (
                      <tr key={p.id} className="static">
                        <td>
                          <b>{p.name}</b>
                        </td>
                        <td className="r">
                          <b>{rmSen(p.gram)}</b>
                        </td>
                        {metal === "emas" && <td className="r">{rmSen(p.tael)}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
