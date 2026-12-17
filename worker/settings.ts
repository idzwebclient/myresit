/*! © Trulab Production. Developed by Trulab Studio Division. */
import { Hono } from "hono";
import { type App, fail } from "./auth";
import * as check from "./check";
import { companyFor } from "./scope";

const settings = new Hono<App>();

export const DEFAULT_PURITIES: [string, string, number][] = [
  ["emas", "999.9", 99.99],
  ["emas", "999", 99.9],
  ["emas", "916", 91.6],
  ["emas", "875", 87.5],
  ["emas", "835", 83.5],
  ["emas", "750", 75],
  ["emas", "585", 58.5],
  ["emas", "375", 37.5],
  ["emas", "Suasa", 0],
  ["perak", "999", 99.9],
  ["perak", "925", 92.5],
];

function hqOnly(role: string) {
  if (role !== "hq") fail(403, "Hanya HQ boleh ubah tetapan");
}

settings.get("/", async (c) => {
  const company = await companyFor(c, c.req.query("company"));
  const [purities, rates] = await c.env.DB.batch([
    c.env.DB.prepare("SELECT id, metal, name, percent FROM purities WHERE company_id = ? AND active = 1 ORDER BY metal, id").bind(company),
    c.env.DB.prepare("SELECT rate_gold, rate_silver FROM companies WHERE id = ?").bind(company),
  ]);
  return c.json({ purities: purities.results, ...(rates.results[0] as object) });
});

settings.post("/purities", async (c) => {
  const user = c.get("user");
  hqOnly(user.role);
  const body = await check.body(c);
  const metal = check.oneOf(body.metal, ["emas", "perak"] as const, "Jenis logam");
  const name = check.text(body, "name", "Mutu", 20);
  const row = await c.env.DB.prepare(
    `INSERT INTO purities (company_id, metal, name, percent) VALUES (?, ?, ?, ?)
     ON CONFLICT (company_id, metal, name) DO UPDATE SET active = 1 RETURNING id`,
  )
    .bind(user.company_id, metal, name, /^\d+(\.\d+)?$/.test(name) ? Math.min(100, Number(name) / 10) : 0)
    .first();
  return c.json(row);
});

settings.patch("/purities/:id", async (c) => {
  const user = c.get("user");
  hqOnly(user.role);
  const body = await check.body(c);
  const percent = Math.round(Number(body.percent) * 100) / 100;
  if (!(percent >= 0 && percent <= 100)) fail(400, "Peratus mesti antara 0 hingga 100");
  await c.env.DB.prepare("UPDATE purities SET percent = ? WHERE id = ? AND company_id = ?").bind(percent, Number(c.req.param("id")), user.company_id).run();
  return c.json({ ok: true });
});

settings.delete("/purities/:id", async (c) => {
  const user = c.get("user");
  hqOnly(user.role);
  await c.env.DB.prepare("UPDATE purities SET active = 0 WHERE id = ? AND company_id = ?").bind(Number(c.req.param("id")), user.company_id).run();
  return c.json({ ok: true });
});

settings.patch("/rates", async (c) => {
  const user = c.get("user");
  hqOnly(user.role);
  const body = await check.body(c);
  const [gold, silver] = [body.rate_gold, body.rate_silver].map((v) => Math.round(Number(v) * 100));
  if (![gold, silver].every((v) => v >= 0 && v <= 100000)) fail(400, "Kadar komisen tidak sah");
  await c.env.DB.prepare("UPDATE companies SET rate_gold = ?, rate_silver = ? WHERE id = ?").bind(gold, silver, user.company_id).run();
  return c.json({ ok: true });
});

const MARKET = "https://goldsilver.goldsilverprice.workers.dev/api/prices";
const TAEL = 37.8;

settings.get("/prices", async (c) => {
  const user = c.get("user");
  if (!["agent", "hq"].includes(user.role)) fail(403, "Tiada kebenaran");
  const res = await fetch(MARKET, { cf: { cacheTtl: 60, cacheEverything: true } });
  if (!res.ok) fail(502, "Harga pasaran tidak dapat dimuatkan. Cuba sebentar lagi.");
  const market = (await res.json()) as { gold: { sell: number }; silver: { buy: number }; updated_at: string };
  const base = { emas: market.gold.sell / TAEL, perak: market.silver.buy };
  const { results } = await c.env.DB.prepare("SELECT id, metal, name, percent FROM purities WHERE company_id = ? AND active = 1 AND percent > 0 ORDER BY metal, percent DESC")
    .bind(user.company_id)
    .all<{ id: number; metal: "emas" | "perak"; name: string; percent: number }>();
  return c.json({
    updated_at: market.updated_at,
    base: { emas: Math.round(base.emas * 100), perak: Math.round(base.perak * 100) },
    list: results.map((p) => {
      const gram = Math.round(base[p.metal] * p.percent);
      return { ...p, gram, tael: Math.round(gram * TAEL) };
    }),
  });
});

export default settings;
