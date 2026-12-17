/*! © Trulab Production. Developed by Trulab Studio Division. */
import { Hono } from "hono";
import { MAX_HEIRS, RELATIONS } from "../shared/heirs";
import { isGlobal } from "../shared/roles";
import { type App, fail } from "./auth";
import * as check from "./check";

const heirs = new Hono<App>();

const list = (db: D1Database, userId: number) =>
  db.prepare("SELECT name, ic_no, relation, phone FROM heirs WHERE user_id = ? ORDER BY id").bind(userId).all().then((r) => r.results);

heirs.get("/", async (c) => {
  const user = c.get("user");
  if (user.role !== "agent") fail(403, "Untuk agent sahaja");
  return c.json(await list(c.env.DB, user.id));
});

heirs.put("/", async (c) => {
  const user = c.get("user");
  if (user.role !== "agent") fail(403, "Untuk agent sahaja");
  const body = await check.body(c);
  const raw = Array.isArray(body.heirs) ? (body.heirs as Record<string, unknown>[]) : [];
  if (raw.length > MAX_HEIRS) fail(400, `Maksimum ${MAX_HEIRS} waris`);
  const rows = raw.map((h, i) => {
    const label = `Waris ${i + 1}`;
    try {
      return [check.name(h, "name", "Nama"), check.ic(h), check.oneOf(h.relation, RELATIONS, "Hubungan"), check.phone(h)];
    } catch (err) {
      fail(400, `${label}: ${(err as Error).message}`);
    }
  });
  const db = c.env.DB;
  await db.batch([
    db.prepare("DELETE FROM heirs WHERE user_id = ?").bind(user.id),
    ...rows.map((r) => db.prepare("INSERT INTO heirs (user_id, name, ic_no, relation, phone) VALUES (?, ?, ?, ?, ?)").bind(user.id, ...r!)),
  ]);
  return c.json(await list(db, user.id));
});

heirs.get("/:id", async (c) => {
  const user = c.get("user");
  const target = await c.env.DB.prepare("SELECT id, company_id, role FROM users WHERE id = ?").bind(Number(c.req.param("id"))).first<{ id: number; company_id: number; role: string }>();
  const allowed = target?.role === "agent" && (isGlobal(user.role) || (user.role === "hq" && user.company_id === target.company_id));
  if (!allowed) fail(403, "Tiada kebenaran");
  return c.json(await list(c.env.DB, target!.id));
});

export default heirs;
