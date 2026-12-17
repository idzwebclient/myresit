/*! © Trulab Production. Developed by Trulab Studio Division. */
import { Hono } from "hono";
import { type App, checkPassword, currentUser, endSession, fail, hashPassword, requireUser, startSession } from "./auth";
import { readFeatures } from "../shared/features";
import { makeCode } from "../shared/codes";
import * as check from "./check";
import { hasSql } from "./features";

const session = new Hono<App>();

session.get("/setup", async (c) => {
  const owner = await c.env.DB.prepare("SELECT 1 FROM users WHERE role = 'owner' LIMIT 1").first();
  return c.json({ needed: !owner });
});

session.post("/setup", async (c) => {
  const body = await check.body(c);
  if (!c.env.SETUP_KEY || body.key !== c.env.SETUP_KEY) fail(403, "Kunci setup salah");
  if (await c.env.DB.prepare("SELECT 1 FROM users WHERE role = 'owner' LIMIT 1").first()) fail(409, "Owner sudah wujud");
  const name = check.name(body, "name", "Nama");
  const row = await c.env.DB.prepare(
    "INSERT INTO users (role, code, name, ic_no, phone, password_hash) VALUES ('owner', ?, ?, ?, ?, ?) RETURNING id",
  )
    .bind(makeCode(name, []), name, check.ic(body), check.phone(body), await hashPassword(check.password(body)))
    .first<{ id: number }>();
  await startSession(c, row!.id);
  return c.json({ ok: true });
});

const MAX_FAILS = 5;

session.post("/login", async (c) => {
  const body = await check.body(c);
  const phone = check.phone(body);
  const db = c.env.DB;
  const fails = await db.prepare("SELECT COUNT(*) AS n FROM login_failures WHERE phone = ? AND at > datetime('now', '-15 minutes')").bind(phone).first<{ n: number }>();
  if (fails!.n >= MAX_FAILS) fail(429, "Terlalu banyak cubaan salah. Cuba lagi selepas 15 minit atau minta reset kata laluan.");
  const user = await db
    .prepare(`SELECT u.id, u.password_hash, u.company_id, co.active AS company_active, u.role <> 'agent' OR ${hasSql("agent")} AS allowed FROM users u LEFT JOIN companies co ON co.id = u.company_id WHERE u.phone = ? AND u.active = 1`)
    .bind(phone)
    .first<{ id: number; password_hash: string; company_id: number | null; company_active: number | null; allowed: number }>();
  const ok = user && (await checkPassword(String(body.password ?? ""), user.password_hash));
  if (!ok) {
    await db.prepare("INSERT INTO login_failures (phone) VALUES (?)").bind(phone).run();
    fail(400, "No. telefon atau kata laluan salah");
  }
  if (user.company_id && !user.company_active) fail(403, "Syarikat anda sedang digantung. Hubungi pihak pengurusan.");
  if (!user.allowed) fail(403, "Akaun agent tidak aktif kerana ciri Agent dimatikan untuk syarikat anda.");
  await db.batch([
    db.prepare("DELETE FROM login_failures WHERE phone = ? OR at < datetime('now', '-1 day')").bind(phone),
    db.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(new Date().toISOString()),
  ]);
  await startSession(c, user.id);
  return c.json({ ok: true });
});

session.post("/logout", async (c) => {
  await endSession(c);
  return c.json({ ok: true });
});

session.get("/me", async (c) => {
  const user = await currentUser(c);
  if (!user) return c.json({ user: null, company: null, branch: null });
  const company = user.company_id
    ? await c.env.DB.prepare("SELECT id, name, code, logo_key, features, (SELECT COUNT(*) FROM withdrawals w WHERE w.company_id = companies.id AND w.status = 'pending') AS pending_payouts FROM companies WHERE id = ?").bind(user.company_id).first<Record<string, unknown>>()
    : null;
  if (company) company.features = readFeatures(company.features);
  const branch = user.branch_id
    ? await c.env.DB.prepare("SELECT id, name, code FROM branches WHERE id = ?").bind(user.branch_id).first()
    : null;
  return c.json({ user, company, branch });
});

session.put("/photo", requireUser, async (c) => {
  const user = c.get("user");
  const key = check.text(await check.body(c), "photo_key", "Gambar profil", 120);
  const folder = user.company_id ? `c${user.company_id}` : "u";
  if (!new RegExp(`^${folder}/[0-9a-f-]{36}$`).test(key) || !(await c.env.FILES.head(key))) fail(400, "Gambar tidak sah atau belum dimuat naik");
  await c.env.DB.prepare("UPDATE users SET photo_key = ? WHERE id = ?").bind(key, user.id).run();
  return c.json({ photo_key: key });
});

session.post("/password", requireUser, async (c) => {
  const body = await check.body(c);
  const user = c.get("user");
  const row = await c.env.DB.prepare("SELECT password_hash FROM users WHERE id = ?").bind(user.id).first<{ password_hash: string }>();
  const current = String(body.current ?? "");
  if (!(await checkPassword(current, row!.password_hash))) fail(400, "Kata laluan semasa salah");
  const next = check.password(body, "next");
  if (next === current) fail(400, "Kata laluan baru mesti berbeza daripada yang lama");
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE users SET password_hash = ?, must_change = 0 WHERE id = ?").bind(await hashPassword(next), user.id),
    c.env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(user.id),
  ]);
  await startSession(c, user.id);
  return c.json({ ok: true });
});

export default session;
