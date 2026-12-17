/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useEffect, useRef, useState } from "react";
import { addDays, count, longDay, rm, rmShort, shortDay } from "./format";

type Point = { day: string; paid: number; count: number };

const H = 200;
const PAD = { top: 12, right: 8, bottom: 28, left: 52 };

function niceMax(value: number) {
  if (value <= 0) return 100;
  const step = 10 ** Math.floor(Math.log10(value));
  return Math.ceil(value / step) * step;
}

export default function TrendChart({ data, from, to }: { data: Point[]; from: string; to: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const [box, setBox] = useState(640);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current!;
    const observer = new ResizeObserver(([entry]) => setBox(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const byDay = new Map(data.map((d) => [d.day, d]));
  const days: Point[] = [];
  for (let d = from; d <= to && days.length < 400; d = addDays(d, 1)) days.push(byDay.get(d) ?? { day: d, paid: 0, count: 0 });

  const width = Math.max(box, days.length * 12 + PAD.left + PAD.right);
  const plotW = width - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const max = niceMax(Math.max(...days.map((d) => d.paid)));
  const slot = plotW / days.length;
  const bar = Math.max(4, Math.min(28, slot - 2));
  const ticks = [0, 0.5, 1].map((t) => t * max);
  const labelEvery = Math.ceil(days.length / Math.max(2, Math.floor(plotW / 64)));
  const active = hover === null ? null : days[hover];

  return (
    <div className="chart" ref={ref}>
      <svg width={width} height={H} role="img" aria-label="Trend belian harian">
        {ticks.map((t) => {
          const y = PAD.top + plotH - (t / max) * plotH;
          return (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y} y2={y} className="grid-line" />
              <text x={PAD.left - 8} y={y + 4} className="axis" textAnchor="end">
                {rmShort(t)}
              </text>
            </g>
          );
        })}
        {days.map((d, i) => {
          const h = (d.paid / max) * plotH;
          const x = PAD.left + i * slot + (slot - bar) / 2;
          return (
            <g key={d.day} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onClick={() => setHover(i)}>
              <rect x={PAD.left + i * slot} y={PAD.top} width={slot} height={plotH} className="hit" />
              {d.paid > 0 && <path d={roundTop(x, PAD.top + plotH - h, bar, h)} className={hover === i ? "bar on" : "bar"} />}
              {i % labelEvery === 0 && (
                <text x={x + bar / 2} y={H - 8} className="axis" textAnchor="middle">
                  {shortDay(d.day)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {active && (
        <div className="tip" style={{ left: Math.min(Math.max(PAD.left + (hover! + 0.5) * slot, 70), width - 70) }}>
          <small>{longDay(active.day)}</small>
          <b>{rm(active.paid)}</b>
          <small>{count(active.count)} resit</small>
        </div>
      )}
    </div>
  );
}

function roundTop(x: number, y: number, w: number, h: number) {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}
