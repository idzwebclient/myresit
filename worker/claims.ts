/*! © Trulab Production. Developed by Trulab Studio Division. */
import { Hono } from "hono";
import { CLAIM_CATEGORIES, CLAIMERS } from "../shared/claims";
import { isGlobal } from "../shared/roles";
import { type App, fail, type User } from "./auth";
import * as check from "./check";
import { stored } from "./files";

const claims = new Hono<App>();

export const APPROVER = `CASE u.role
  WHEN 'staff' THEN COALESCE(
    (SELECT m.id FROM users m WHERE m.role = 'manager' AND m.branch_id = c.branch_id AND m.active = 1 ORDER BY m.id LIMIT 1),
    (SELECT p.id FROM users p WHERE p.id = b.partner_id AND p.active = 1))
  WHEN 'manager' THEN (SELECT p.id FROM users p WHERE p.id = b.partner_id AND p.active = 1)
END`;

const BASE = `FROM claims c
  JOIN users u ON u.id = c.user_id
  LEFT JOIN branches b ON b.id = c.branch_id
  LEFT JOIN users d ON d.id = c.decided_by`;

function visible(user: User): [string, unknown[]] {
  if (isGlobal(user.role)) return ["1 = 1", []];
  if (user.role === "hq") return ["c.company_id = ?", [user.company_id]];
  if (user.role === "partner") return ["c.company_id = ? AND (c.user_id = ? OR b.partner_id = ?)", [user.company_id, user.id, user.id]];
  if (user.role === "manager") return ["c.company_id = ? AND (c.user_id = ? OR (c.branch_id = ? AND u.role = 'staff'))", [user.company_id, user.id, user.branch_id]];
  return ["c.user_id = ?", [user.id]];
}

const mine = (user: User) => (user.role === "hq" ? `(${APPROVER}) IS NULL AND c.company_id = ?` : `(${APPROVER}) = ?`);
const mineArg = (user: User) => (user.role === "hq" ? user.company_id : user.id);

claims.get("/", async (c) => {
  const user = c.get("user");
  if (user.role === "agent") fail(403, "Tiada kebenaran");
  const [where, args] = visible(user);
  const { results } = await c.env.DB.prepare(
    `SELECT c.id, c.claim_date, c.category, c.amount_sen, c.purpose, c.receipt_key, c.status, c.remark,
       datetime(c.created_at, '+8 hours') AS created_at, datetime(c.decided_at, '+8 hours') AS decided_at,
       c.user_id, u.name AS claimant, u.role AS claimant_role, b.name AS branch, b.state, d.name AS decided_name,
       CASE WHEN c.status = 'pending' AND ${mine(user)} THEN 1 ELSE 0 END AS can_decide,
       COALESCE((SELECT a.name FROM users a WHERE a.id = (${APPROVER})), 'HQ') AS approver
     ${BASE} WHERE ${where}
     ORDER BY c.status = 'pending' DESC, c.claim_date DESC, c.id DESC LIMIT 500`,
  )
    .bind(mineArg(user), ...args)
    .all();
  return c.json(results);
});

claims.post("/", async (c) => {
  const user = c.get("user");
  if (!(CLAIMERS as readonly string[]).includes(user.role)) fail(403, "Hanya partner, manager dan staff boleh tuntut kos");
  const body = await check.body(c);
  const date = typeof body.claim_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.claim_date) ? body.claim_date : fail(400, "Pilih tarikh kos");
  const today = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
  if (date > today) fail(400, "Tarikh kos tidak boleh pada masa depan");
  const category = check.oneOf(body.category, CLAIM_CATEGORIES, "Kategori");
  const amount = Math.round(Number(body.amount) * 100);
  if (!(amount > 0 && amount <= 1_000_000)) fail(400, "Jumlah kos tidak sah");
  const purpose = check.text(body, "purpose", "Tujuan", 200);
  const receipt = check.text(body, "receipt_key", "Gambar resit kos", 120);
  if (!(await stored(c.env, user.company_id!, [receipt]))) fail(400, "Fail resit tidak sah atau belum dimuat naik");

  let branch = user.branch_id;
  if (user.role === "partner") {
    const picked = check.id(body, "branch_id");
    branch = picked
      ? ((await c.env.DB.prepare("SELECT id FROM branches WHERE id = ? AND partner_id = ?").bind(picked, user.id).first<{ id: number }>())?.id ?? fail(400, "Cawangan bukan di bawah anda"))
      : null;
  }

  const row = await c.env.DB.prepare(
    "INSERT INTO claims (company_id, branch_id, user_id, claim_date, category, amount_sen, purpose, receipt_key) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id",
  )
    .bind(user.company_id, branch, user.id, date, category, amount, purpose, receipt)
    .first();
  return c.json(row);
});

claims.post("/:id/decide", async (c) => {
  const user = c.get("user");
  const body = await check.body(c);
  const approve = body.approve === true;
  const remark = approve ? check.optional(body, "remark", 300) : check.text(body, "remark", "Sebab tidak lulus", 300);
  const done = await c.env.DB.prepare(
    `UPDATE claims SET status = ?, remark = ?, decided_by = ?, decided_at = datetime('now')
     WHERE id = (SELECT c.id ${BASE} WHERE c.id = ? AND c.status = 'pending' AND c.user_id != ? AND ${mine(user)})`,
  )
    .bind(approve ? "approved" : "rejected", remark, user.id, Number(c.req.param("id")), user.id, mineArg(user))
    .run();
  if (!done.meta.changes) fail(403, "Anda bukan pelulus tuntutan ini atau ia sudah diputuskan");
  return c.json({ ok: true });
});

claims.delete("/:id", async (c) => {
  const user = c.get("user");
  const done = await c.env.DB.prepare("DELETE FROM claims WHERE id = ? AND user_id = ? AND status = 'pending'").bind(Number(c.req.param("id")), user.id).run();
  if (!done.meta.changes) fail(400, "Hanya tuntutan anda yang belum diputuskan boleh dibatalkan");
  return c.json({ ok: true });
});

export default claims;
