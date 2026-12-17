/*! © Trulab Production. Developed by Trulab Studio Division. */
import { Hono } from "hono";
import { STATES } from "../shared/roles";
import { type App, fail } from "./auth";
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
  if (!["owner", "hq", "partner"].includes(user.role)) fail(403, "Tiada kebenaran");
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

  const code = check.code(body, "code", "Kod cawangan", 1, 4);
  if (await c.env.DB.prepare("SELECT 1 FROM branches WHERE company_id = ? AND code = ?").bind(company, code).first()) {
    fail(409, "Kod cawangan sudah digunakan");
  }
  const prefix = await c.env.DB.prepare("SELECT co.code || ? AS full FROM companies co WHERE co.id = ?").bind(code, company).first<{ full: string }>();
  if (await c.env.DB.prepare("SELECT 1 FROM branches b JOIN companies co ON co.id = b.company_id WHERE co.code || b.code = ?").bind(prefix!.full).first()) {
    fail(409, "Kod ini akan menghasilkan no. resit yang sama dengan syarikat lain. Pilih kod cawangan lain.");
  }
  const row = await c.env.DB.prepare(
    "INSERT INTO branches (company_id, partner_id, name, code, state, address, phone) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id",
  )
    .bind(company, partnerId, check.name(body, "name", "Nama cawangan"), code, state, check.nameOptional(body, "address"), check.optional(body, "phone", 30))
    .first();
  return c.json(row);
});

branches.patch("/:id", async (c) => {
  const user = c.get("user");
  if (!["owner", "hq"].includes(user.role)) fail(403, "Hanya HQ boleh ubah cawangan");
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
