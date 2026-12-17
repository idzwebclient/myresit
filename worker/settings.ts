/*! © Trulab Production. Developed by Trulab Studio Division. */
import { Hono } from "hono";
import { type App, fail } from "./auth";
import * as check from "./check";
import { companyFor } from "./scope";

const settings = new Hono<App>();

export const DEFAULT_PURITIES: [string, string][] = [
  ["emas", "999.9"],
  ["emas", "999"],
  ["emas", "916"],
  ["emas", "875"],
  ["emas", "835"],
  ["emas", "750"],
  ["emas", "585"],
  ["emas", "375"],
  ["emas", "Suasa"],
  ["perak", "999"],
  ["perak", "925"],
];

function hqOnly(role: string) {
  if (role !== "hq") fail(403, "Hanya HQ boleh ubah tetapan");
}

settings.get("/", async (c) => {
  const company = await companyFor(c, c.req.query("company"));
  const [purities, rates] = await c.env.DB.batch([
    c.env.DB.prepare("SELECT id, metal, name FROM purities WHERE company_id = ? AND active = 1 ORDER BY metal, id").bind(company),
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
    `INSERT INTO purities (company_id, metal, name) VALUES (?, ?, ?)
     ON CONFLICT (company_id, metal, name) DO UPDATE SET active = 1 RETURNING id`,
  )
    .bind(user.company_id, metal, name)
    .first();
  return c.json(row);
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

export default settings;
