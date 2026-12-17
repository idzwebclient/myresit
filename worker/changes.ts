/*! © Trulab Production. Developed by Trulab Studio Division. */
import { Hono } from "hono";
import { isGlobal } from "../shared/roles";
import { type App, fail } from "./auth";
import * as check from "./check";
import { manages, TARGET, type Target } from "./users";

const changes = new Hono<App>();

async function phoneFree(db: D1Database, phone: string, userId: number) {
  if (await db.prepare("SELECT 1 FROM users WHERE phone = ? AND id != ?").bind(phone, userId).first()) fail(409, "No. telefon sudah didaftarkan");
}

changes.get("/mine", async (c) => {
  const row = await c.env.DB.prepare(
    `SELECT ch.id, ch.name, ch.phone, ch.reason, ch.status, ch.remark, datetime(ch.created_at, '+8 hours') AS created_at,
       datetime(ch.decided_at, '+8 hours') AS decided_at, d.name AS decided_name
     FROM profile_changes ch LEFT JOIN users d ON d.id = ch.decided_by
     WHERE ch.user_id = ? ORDER BY ch.id DESC LIMIT 1`,
  )
    .bind(c.get("user").id)
    .first();
  return c.json(row);
});

changes.post("/", async (c) => {
  const user = c.get("user");
  const body = await check.body(c);
  const name = check.name(body, "name", "Nama penuh");
  const phone = check.phone(body);
  if (name === user.name && phone === user.phone) fail(400, "Tiada perubahan");
  await phoneFree(c.env.DB, phone, user.id);
  if (user.role === "owner") {
    await c.env.DB.prepare("UPDATE users SET name = ?, phone = ? WHERE id = ?").bind(name, phone, user.id).run();
    return c.json({ applied: true });
  }
  const reason = check.optional(body, "reason", 200);
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM profile_changes WHERE user_id = ? AND status = 'pending'").bind(user.id),
    c.env.DB.prepare("INSERT INTO profile_changes (company_id, user_id, name, phone, reason) VALUES (?, ?, ?, ?, ?)").bind(user.company_id, user.id, name, phone, reason),
  ]);
  return c.json({ applied: false });
});

changes.delete("/mine", async (c) => {
  await c.env.DB.prepare("DELETE FROM profile_changes WHERE user_id = ? AND status = 'pending'").bind(c.get("user").id).run();
  return c.json({ ok: true });
});

changes.get("/", async (c) => {
  const actor = c.get("user");
  if (!["owner", "admin", "hq", "partner", "manager"].includes(actor.role)) return c.json([]);
  const { results } = await c.env.DB.prepare(
    `SELECT ch.id, ch.name, ch.phone, ch.reason, datetime(ch.created_at, '+8 hours') AS created_at,
       u.id AS user_id, u.name AS old_name, u.phone AS old_phone, u.code, u.active, u.role, u.company_id, u.state, u.branch_id,
       b.partner_id, b.name AS branch_name, co.name AS company
     FROM profile_changes ch
     JOIN users u ON u.id = ch.user_id
     LEFT JOIN branches b ON b.id = u.branch_id
     LEFT JOIN companies co ON co.id = u.company_id
     WHERE ch.status = 'pending' AND (? OR ch.company_id = ?)
     ORDER BY ch.id`,
  )
    .bind(isGlobal(actor.role) ? 1 : 0, actor.company_id)
    .all<Target & Record<string, unknown>>();
  return c.json(results.filter((r) => manages(actor, { ...r, id: Number(r.user_id) })));
});

changes.post("/:id/decide", async (c) => {
  const actor = c.get("user");
  const body = await check.body(c);
  const approve = body.approve === true;
  const remark = approve ? check.optional(body, "remark", 200) : check.text(body, "remark", "Sebab tidak lulus", 200);
  const db = c.env.DB;
  const change = await db
    .prepare("SELECT id, user_id, name, phone FROM profile_changes WHERE id = ? AND status = 'pending'")
    .bind(Number(c.req.param("id")))
    .first<{ id: number; user_id: number; name: string; phone: string }>();
  if (!change) fail(404, "Permohonan tidak dijumpai atau sudah diputuskan");
  const target = await db.prepare(`${TARGET} WHERE u.id = ?`).bind(change.user_id).first<Target>();
  if (!target || !manages(actor, target)) fail(403, "Anda tidak boleh luluskan permohonan ini");
  if (approve) await phoneFree(db, change.phone, change.user_id);
  await db.batch([
    db.prepare("UPDATE profile_changes SET status = ?, remark = ?, decided_by = ?, decided_at = datetime('now') WHERE id = ?").bind(approve ? "approved" : "rejected", remark, actor.id, change.id),
    ...(approve ? [db.prepare("UPDATE users SET name = ?, phone = ? WHERE id = ?").bind(change.name, change.phone, change.user_id)] : []),
  ]);
  return c.json({ ok: true });
});

export default changes;
