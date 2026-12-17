/*! © Trulab Production. Developed by Trulab Studio Division. */
import { Hono } from "hono";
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
  const sql = "SELECT id, name, code, ssm, address, phone, logo_key, active, features FROM companies";
  const { results } =
    user.role === "owner"
      ? await c.env.DB.prepare(`${sql} ORDER BY name`).all<Record<string, unknown>>()
      : await c.env.DB.prepare(`${sql} WHERE id = ?`).bind(user.company_id).all<Record<string, unknown>>();
  return c.json(results.map((r) => ({ ...r, features: readFeatures(r.features) })));
});

companies.post("/", async (c) => {
  if (c.get("user").role !== "owner") fail(403, "Hanya Owner boleh tambah syarikat");
  const body = await check.body(c);
  const { results: taken } = await c.env.DB.prepare("SELECT code FROM companies").all<{ code: string }>();
  const code = companyCode(check.name(body, "name", "Nama syarikat"), taken.map((t) => t.code));
  const row = await c.env.DB.prepare(
    "INSERT INTO companies (name, ssm, address, phone, logo_key, code, features) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id",
  )
    .bind(...fields(body), code, JSON.stringify(picked(body)))
    .first<{ id: number }>();
  await c.env.DB.batch(DEFAULT_PURITIES.map(([metal, name, percent]) => c.env.DB.prepare("INSERT INTO purities (company_id, metal, name, percent) VALUES (?, ?, ?, ?)").bind(row!.id, metal, name, percent)));
  return c.json(row);
});

companies.patch("/:id", async (c) => {
  const user = c.get("user");
  const id = Number(c.req.param("id"));
  if (!(user.role === "owner" || (user.role === "hq" && user.company_id === id))) fail(403, "Tiada kebenaran");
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
