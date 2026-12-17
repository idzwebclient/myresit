/*! © Trulab Production. Developed by Trulab Studio Division. */
import { Hono } from "hono";
import { STATES } from "../shared/roles";
import { type App, fail } from "./auth";
import { makeCode } from "../shared/codes";
import * as check from "./check";
import { branchFilter, companyFor } from "./scope";

const branches = new Hono<App>();

branches.get("/", async (c) => {
  const company = await companyFor(c, c.req.query("company"));
  const filter = branchFilter(c);
  const { results } = await c.env.DB.prepare(
    `SELECT b.id, b.name, b.code, b.state, b.address, b.phone, b.partner_id, b.active, p.name AS partner_name,
       (SELECT name FROM users m WHERE m.branch_id = b.id AND m.role = 'manager' AND m.active = 1) AS manager_name
     FROM branches b LEFT JOIN users p ON p.id = b.partner_id
     WHERE b.company_id = ? AND ${filter.sql} ORDER BY b.state, b.name`,
  )
    .bind(company, ...filter.args)
    .all();
  return c.json(results);
});

branches.post("/", async (c) => {
  const user = c.get("user");
  if (!["owner", "admin", "hq", "partner"].includes(user.role)) fail(403, "Tiada kebenaran");
  const body = await check.body(c);
  const company = await companyFor(c, body.company_id);
  const isPartner = user.role === "partner";
  const partnerId = isPartner ? user.id : check.id(body, "partner_id");
  const state = isPartner ? user.state! : check.oneOf(body.state, STATES, "Negeri");

  if (!isPartner && partnerId) {
    const partner = await c.env.DB.prepare("SELECT state FROM users WHERE id = ? AND company_id = ? AND role = 'partner'")
      .bind(partnerId, company)
      .first<{ state: string }>();
    if (!partner) fail(400, "Partner tidak dijumpai");
    if (partner.state !== state) fail(400, "Negeri cawangan mesti sama dengan negeri partner");
  }

  const name = check.name(body, "name", "Nama cawangan");
  const { results: taken } = await c.env.DB.prepare("SELECT code FROM branches WHERE company_id = ?").bind(company).all<{ code: string }>();
  const owner = await c.env.DB.prepare("SELECT name FROM companies WHERE id = ?").bind(company).first<{ name: string }>();
  const code = makeCode(name, taken.map((t) => t.code), owner!.name);
  const row = await c.env.DB.prepare(
    "INSERT INTO branches (company_id, partner_id, name, code, state, address, phone) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id",
  )
    .bind(company, partnerId, name, code, state, check.nameOptional(body, "address"), check.optional(body, "phone", 30))
    .first();
  return c.json(row);
});

branches.patch("/:id", async (c) => {
  const user = c.get("user");
  if (!["owner", "admin", "hq"].includes(user.role)) fail(403, "Hanya HQ boleh ubah cawangan");
  const body = await check.body(c);
  const company = await companyFor(c, body.company_id);
  const branch = await c.env.DB.prepare("SELECT id, partner_id FROM branches WHERE id = ? AND company_id = ?")
    .bind(Number(c.req.param("id")), company)
    .first<{ id: number; partner_id: number | null }>();
  if (!branch) fail(404, "Cawangan tidak dijumpai");
  await c.env.DB.prepare("UPDATE branches SET name = ?, address = ?, phone = ?, active = ? WHERE id = ?")
    .bind(check.name(body, "name", "Nama cawangan"), check.nameOptional(body, "address"), check.optional(body, "phone", 30), body.active === false ? 0 : 1, branch.id)
    .run();
  return c.json({ ok: true });
});

export default branches;
