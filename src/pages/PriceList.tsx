/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useEffect, useRef, useState } from "react";
import { api, type Prices } from "../api";
import { rmSen } from "../format";
import { Icon } from "../icons";
import { Empty, PageHead, Skeleton } from "../ui";

const zone = { timeZone: "Asia/Kuala_Lumpur" } as const;
const CLOCK_TIME = new Intl.DateTimeFormat("ms-MY", { ...zone, hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true });
const CLOCK_DATE = new Intl.DateTimeFormat("ms-MY", { ...zone, weekday: "long", day: "numeric", month: "long", year: "numeric" });
const GROUPS = [
  { metal: "emas", label: "Emas" },
  { metal: "perak", label: "Perak" },
] as const;

type Trend = Record<number, "up" | "down">;

export default function PriceList() {
  const [data, setData] = useState<Prices | null>(null);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => new Date());
  const [trend, setTrend] = useState<Trend>({});
  const last = useRef<Record<number, number>>({});

  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    const load = () =>
      api<Prices>("/settings/prices").then(
        (next) => {
          const moved: Trend = {};
          for (const p of next.list) {
            const before = last.current[p.id];
            if (before && before !== p.gram) moved[p.id] = p.gram > before ? "up" : "down";
            last.current[p.id] = p.gram;
          }
          setTrend(moved);
          setData(next);
          setError("");
        },
        (e) => setError(e.message),
      );
    load();
    const timer = setInterval(load, 30_000);
    return () => clearInterval(timer);
  }, []);

  const top = (metal: "emas" | "perak") => data?.list.find((p) => p.metal === metal);
  const updated = data?.updated_at.split(" ")[1]?.slice(0, 5);

  return (
    <section>
      <PageHead title="Harga belian" subtitle="Harga segram untuk dikongsi dengan customer" />

      <div className="hero live">
        <div className="hero-main">
          <span className="hero-label">
            <span className="live-dot" /> Live · waktu Malaysia
          </span>
          <b>{CLOCK_TIME.format(now)}</b>
          <span className="hero-sub">{CLOCK_DATE.format(now)}</span>
        </div>
        <dl className="hero-side">
          <div>
            <dt>Emas {top("emas")?.name}</dt>
            <dd>{top("emas") ? rmSen(top("emas")!.gram) : "—"}</dd>
          </div>
          <div>
            <dt>Perak {top("perak")?.name}</dt>
            <dd>{top("perak") ? rmSen(top("perak")!.gram) : "—"}</dd>
          </div>
          <div>
            <dt>Kemas kini</dt>
            <dd>{updated ?? "—"}</dd>
          </div>
        </dl>
      </div>

      {error && <p className="alert">{error}</p>}

      {!data ? (
        !error && <Skeleton />
      ) : !data.list.length ? (
        <div className="card">
          <Empty icon="gem" title="Belum ada harga" text="HQ belum tetapkan harga untuk mutu emas dan perak." />
        </div>
      ) : (
        <div className="price-lists">
          {GROUPS.map(({ metal, label }) => {
            const list = data.list.filter((p) => p.metal === metal);
            if (!list.length) return null;
            return (
              <div key={metal} className={`card flush price-list ${metal}`}>
                <div className="card-head">
                  <h2>
                    <Icon name="gem" size={16} /> {label}
                  </h2>
                  <span className="muted">Harga segram</span>
                </div>
                <ul>
                  {list.map((p) => (
                    <li key={p.id}>
                      <span className="purity">{p.name}</span>
                      <span className={`move ${trend[p.id] ?? ""}`}>{trend[p.id] === "up" ? "▲" : trend[p.id] === "down" ? "▼" : ""}</span>
                      <b>{rmSen(p.gram)}</b>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
