/*! © Trulab Production. Developed by Trulab Studio Division. */
import { Hono } from "hono";
import { isGlobal } from "../shared/roles";
import { type App, fail } from "./auth";
import { upper } from "../shared/text";
import { FEATURES, readFeatures } from "../shared/features";
import { companyCode } from "../shared/codes";
import * as check from "./check";
import { DEFAULT_PURITIES } from "./settings";

const companies = new Hono<App>();

const fields = (body: Record<string, unknown>) => [
  check.name(body, "name", "Nama syarikat"),
  upper(check.optional(body, "ssm", 40)),
  check.nameOptional(body, "address"),
  check.optional(body, "phone", 30),
  logoKey(body),
];

const picked = (body: Record<string, unknown>) => FEATURES.map((f) => f.key).filter((k) => Array.isArray(body.features) && body.features.includes(k));

function logoKey(body: Record<string, unknown>) {
  const key = check.optional(body, "logo_key", 120);
  if (key && !/^logo\/[0-9a-f-]{36}$/.test(key)) fail(400, "Logo tidak sah");
  return key || null;
}

companies.get("/", async (c) => {
  const user = c.get("user");
  const sql = "SELECT id, name, code, ssm, address, phone, logo_key, active, features, demo FROM companies";
  const { results } =
    isGlobal(user.role)
      ? await c.env.DB.prepare(`${sql} ORDER BY name`).all<Record<string, unknown>>()
      : await c.env.DB.prepare(`${sql} WHERE id = ?`).bind(user.company_id).all<Record<string, unknown>>();
  return c.json(results.map((r) => ({ ...r, features: readFeatures(r.features) })));
});

companies.post("/", async (c) => {
  const role = c.get("user").role;
  if (!isGlobal(role)) fail(403, "Hanya Owner dan Admin boleh tambah syarikat");
  const body = await check.body(c);
  const { results: taken } = await c.env.DB.prepare("SELECT code FROM companies").all<{ code: string }>();
  const code = companyCode(check.name(body, "name", "Nama syarikat"), taken.map((t) => t.code));
  const row = await c.env.DB.prepare(
    "INSERT INTO companies (name, ssm, address, phone, logo_key, code, features) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id",
  )
    .bind(...fields(body), code, JSON.stringify(role === "owner" ? picked(body) : []))
    .first<{ id: number }>();
  await c.env.DB.batch(DEFAULT_PURITIES.map(([metal, name, percent]) => c.env.DB.prepare("INSERT INTO purities (company_id, metal, name, percent) VALUES (?, ?, ?, ?)").bind(row!.id, metal, name, percent)));
  return c.json(row);
});

const DEMO = "company_id IN (SELECT value FROM json_each(?))";
const DEMO_USERS = `SELECT id FROM users WHERE ${DEMO}`;

companies.delete("/demo", async (c) => {
  if (c.get("user").role !== "owner") fail(403, "Hanya Owner boleh buang data dummy");
  const db = c.env.DB;
  const { results } = await db.prepare("SELECT id, logo_key FROM companies WHERE demo = 1").all<{ id: number; logo_key: string | null }>();
  if (!results.length) return c.json({ removed: 0 });
  const ids = JSON.stringify(results.map((r) => r.id));
  await db.batch(
    [
      `DELETE FROM sessions WHERE user_id IN (${DEMO_USERS})`,
      `DELETE FROM login_failures WHERE phone IN (SELECT phone FROM users WHERE ${DEMO})`,
      `DELETE FROM receipt_items WHERE receipt_id IN (SELECT id FROM receipts WHERE ${DEMO})`,
      `DELETE FROM receipts WHERE ${DEMO}`,
      `DELETE FROM customers WHERE ${DEMO}`,
      `DELETE FROM withdrawals WHERE ${DEMO}`,
      `DELETE FROM claims WHERE ${DEMO}`,
      `DELETE FROM profile_changes WHERE user_id IN (${DEMO_USERS})`,
      `DELETE FROM heirs WHERE user_id IN (${DEMO_USERS})`,
      `DELETE FROM purities WHERE ${DEMO}`,
      `UPDATE branches SET partner_id = NULL WHERE ${DEMO}`,
      `DELETE FROM users WHERE ${DEMO}`,
      `DELETE FROM branches WHERE ${DEMO}`,
      "DELETE FROM companies WHERE id IN (SELECT value FROM json_each(?))",
    ].map((sql) => db.prepare(sql).bind(ids)),
  );
  for (const { id, logo_key } of results) {
    if (logo_key) await c.env.FILES.delete(logo_key);
    let cursor: string | undefined;
    do {
      const list = await c.env.FILES.list({ prefix: `c${id}/`, cursor, limit: 1000 });
      if (list.objects.length) await c.env.FILES.delete(list.objects.map((o) => o.key));
      cursor = list.truncated ? list.cursor : undefined;
    } while (cursor);
  }
  return c.json({ removed: results.length });
});

companies.patch("/:id", async (c) => {
  const user = c.get("user");
  const id = Number(c.req.param("id"));
  if (!(isGlobal(user.role) || (user.role === "hq" && user.company_id === id))) fail(403, "Tiada kebenaran");
  const body = await check.body(c);
  await c.env.DB.prepare("UPDATE companies SET name = ?, ssm = ?, address = ?, phone = ?, logo_key = ? WHERE id = ?")
    .bind(...fields(body), id)
    .run();
  if (user.role === "owner" && typeof body.active === "boolean") {
    await c.env.DB.prepare("UPDATE companies SET active = ? WHERE id = ?").bind(body.active ? 1 : 0, id).run();
  }
  if (user.role === "owner" && Array.isArray(body.features)) {
    await c.env.DB.prepare("UPDATE companies SET features = ? WHERE id = ?").bind(JSON.stringify(picked(body)), id).run();
  }
  return c.json({ ok: true });
});

export default companies;
