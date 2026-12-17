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

const zone = { timeZone: "Asia/Kuala_Lumpur" } as const;
const CLOCK_TIME = new Intl.DateTimeFormat("ms-MY", { ...zone, hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true });
const CLOCK_DATE = new Intl.DateTimeFormat("ms-MY", { ...zone, weekday: "long", day: "numeric", month: "long", year: "numeric" });

export default function PriceList() {
  const [data, setData] = useState<Prices | null>(null);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(tick);
  }, []);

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
    const timer = setInterval(load, 30_000);
    return () => clearInterval(timer);
  }, []);

  return (
    <section>
      <PageHead title="Harga hari ini" subtitle={data ? `Harga pasaran dikemas kini ${data.updated_at}` : "Memuatkan…"} />
      <div className="clock" aria-live="off">
        <span className="live-dot" />
        <b>{CLOCK_TIME.format(now)}</b>
        <span>{CLOCK_DATE.format(now)}</span>
      </div>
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
                      <th className="r">Harga segram</th>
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
