/*! © Trulab Production. Developed by Trulab Studio Division. */
import { type Context, Hono } from "hono";
import { makeCode } from "../shared/codes";
import { CREATES, isGlobal, NEEDS_BRANCH, NEEDS_STATE, ROLES, STATES } from "../shared/roles";
import { type App, fail, hashPassword, type User } from "./auth";
import * as check from "./check";
import { enabled } from "./features";
import { companyFor } from "./scope";

const users = new Hono<App>();

const COLUMNS = `u.id, u.code, u.role, u.name, u.ic_no, u.phone, u.state, u.branch_id, u.photo_key, u.ic_key, u.active,
  u.created_at, b.name AS branch_name, r.name AS recruiter_name`;

users.get("/", async (c) => {
  const user = c.get("user");
  const company = await companyFor(c, c.req.query("company"));
  const where: Record<string, [string, unknown[]]> = {
    partner: ["(b.partner_id = ? OR (u.role = 'agent' AND u.state = ?))", [user.id, user.state]],
    manager: ["u.branch_id = ? AND u.role = 'staff'", [user.branch_id]],
    agent: ["u.recruited_by = ?", [user.id]],
    staff: ["u.id = ?", [user.id]],
  };
  const [sql, args] = where[user.role] ?? ["1 = 1", []];
  const agents = (await enabled(c.env.DB, company, "agent")) ? "" : "AND u.role <> 'agent'";
  const { results } = await c.env.DB.prepare(
    `SELECT ${COLUMNS} FROM users u
     LEFT JOIN branches b ON b.id = u.branch_id
     LEFT JOIN users r ON r.id = u.recruited_by
     WHERE u.company_id = ? AND ${sql} ${agents} ORDER BY u.role, u.name`,
  )
    .bind(company, ...args)
    .all();
  return c.json(results);
});

users.get("/admins", async (c) => {
  if (c.get("user").role !== "owner") fail(403, "Hanya Owner");
  const { results } = await c.env.DB.prepare(
    `SELECT ${COLUMNS} FROM users u
     LEFT JOIN branches b ON b.id = u.branch_id
     LEFT JOIN users r ON r.id = u.recruited_by
     WHERE u.role = 'admin' ORDER BY u.name`,
  ).all();
  return c.json(results);
});

const phoneTaken = async (c: Context<App>, phone: string) => {
  if (await c.env.DB.prepare("SELECT 1 FROM users WHERE phone = ?").bind(phone).first()) fail(409, "No. telefon sudah didaftarkan");
};

users.post("/", async (c) => {
  const actor = c.get("user");
  const body = await check.body(c);
  const role = check.oneOf(body.role, ROLES, "Peranan");
  if (!CREATES[actor.role].includes(role)) fail(403, "Anda tidak boleh daftar peranan ini");

  if (role === "admin") {
    const name = check.name(body, "name", "Nama");
    const icNo = check.ic(body);
    const phone = check.phone(body);
    const password = check.password(body);
    await phoneTaken(c, phone);
    const { results: taken } = await c.env.DB.prepare("SELECT code FROM users WHERE company_id IS NULL AND code IS NOT NULL").all<{ code: string }>();
    const row = await c.env.DB.prepare(
      "INSERT INTO users (code, role, name, ic_no, phone, password_hash, must_change, created_by) VALUES (?, 'admin', ?, ?, ?, ?, 1, ?) RETURNING id",
    )
      .bind(makeCode(name, taken.map((t) => t.code)), name, icNo, phone, await hashPassword(password), actor.id)
      .first();
    return c.json(row);
  }

  const company = await companyFor(c, body.company_id);
  if (role === "agent" && !(await enabled(c.env.DB, company, "agent"))) fail(403, "Ciri Agent tidak diaktifkan untuk syarikat ini");
  const name = check.name(body, "name", "Nama");
  const icNo = check.ic(body);
  const phone = check.phone(body);
  const password = check.password(body);
  const photo = check.text(body, "photo_key", "Gambar diri", 120);
  const icPhoto = check.text(body, "ic_key", "Gambar IC", 120);
  for (const key of [photo, icPhoto]) if (!key.startsWith(`c${company}/`)) fail(400, "Fail gambar tidak sah");

  let state: string | null = null;
  let branchId: number | null = null;
  let recruiter: number | null = null;

  if (NEEDS_STATE.includes(role)) {
    state = ["partner", "agent"].includes(actor.role) ? actor.state : check.oneOf(body.state, STATES, "Negeri");
  }

  if (role === "agent") {
    recruiter = actor.role === "agent" ? actor.id : check.id(body, "recruited_by");
    if (recruiter && actor.role !== "agent") {
      const ok = await c.env.DB.prepare("SELECT 1 FROM users WHERE id = ? AND company_id = ? AND role = 'agent' AND state = ?")
        .bind(recruiter, company, state)
        .first();
      if (!ok) fail(400, "Agent perekrut mesti dari negeri yang sama");
    }
  }

  if (NEEDS_BRANCH.includes(role)) {
    branchId = actor.role === "manager" ? actor.branch_id : check.id(body, "branch_id");
    const branch = branchId
      ? await c.env.DB.prepare("SELECT partner_id FROM branches WHERE id = ? AND company_id = ?").bind(branchId, company).first<{ partner_id: number | null }>()
      : null;
    if (!branch) fail(400, "Pilih cawangan");
    if (actor.role === "partner" && branch.partner_id !== actor.id) fail(403, "Cawangan ini bukan di bawah anda");
    if (role === "manager") {
      const taken = await c.env.DB.prepare("SELECT 1 FROM users WHERE branch_id = ? AND role = 'manager' AND active = 1").bind(branchId).first();
      if (taken) fail(409, "Cawangan ini sudah ada manager");
    }
  }

  await phoneTaken(c, phone);

  const { results: taken } = await c.env.DB.prepare("SELECT code FROM users WHERE company_id = ? AND code IS NOT NULL").bind(company).all<{ code: string }>();
  const code = makeCode(name, taken.map((t) => t.code));
  const row = await c.env.DB.prepare(
    `INSERT INTO users (company_id, code, role, name, ic_no, phone, password_hash, must_change, state, branch_id, recruited_by, photo_key, ic_key, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?) RETURNING id`,
  )
    .bind(company, code, role, name, icNo, phone, await hashPassword(password), state, branchId, recruiter, photo, icPhoto, actor.id)
    .first();
  return c.json(row);
});

const MANAGES: Record<string, string[]> = {
  owner: ["admin", "hq", "partner", "manager", "staff", "agent"],
  admin: ["hq", "partner", "manager", "staff", "agent"],
  hq: ["partner", "manager", "staff", "agent"],
  partner: ["manager", "staff", "agent"],
  manager: ["staff"],
};

const DEACTIVATES = ["owner", "admin", "hq", "partner"];

export type Target = { id: number; active: number; role: string; company_id: number | null; state: string | null; branch_id: number | null; partner_id: number | null };

export const TARGET = "SELECT u.id, u.active, u.role, u.company_id, u.state, u.branch_id, b.partner_id FROM users u LEFT JOIN branches b ON b.id = u.branch_id";

export function manages(actor: User, target: Target) {
  if (!MANAGES[actor.role]?.includes(target.role)) return false;
  if (!isGlobal(actor.role) && target.company_id !== actor.company_id) return false;
  if (actor.role === "partner") return target.role === "agent" ? target.state === actor.state : target.partner_id === actor.id;
  if (actor.role === "manager") return target.branch_id === actor.branch_id;
  return true;
}

async function managed(c: Context<App>) {
  const target = await c.env.DB.prepare(`${TARGET} WHERE u.id = ?`).bind(Number(c.req.param("id"))).first<Target>();
  if (!target || !manages(c.get("user"), target)) fail(403, "Anda tidak boleh urus pengguna ini");
  return target;
}

users.patch("/:id", async (c) => {
  const target = await managed(c);
  const body = await check.body(c);
  const name = check.name(body, "name", "Nama");
  const phone = check.phone(body);
  const active = body.active === false ? 0 : 1;
  if (active !== target.active && !DEACTIVATES.includes(c.get("user").role)) fail(403, "Hanya HQ atau partner boleh ubah status akaun");
  if (await c.env.DB.prepare("SELECT 1 FROM users WHERE phone = ? AND id != ?").bind(phone, target.id).first()) fail(409, "No. telefon sudah didaftarkan");
  if (active && target.role === "manager") {
    const taken = await c.env.DB.prepare("SELECT 1 FROM users WHERE branch_id = ? AND role = 'manager' AND active = 1 AND id != ?").bind(target.branch_id, target.id).first();
    if (taken) fail(409, "Cawangan ini sudah ada manager aktif");
  }
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE users SET name = ?, phone = ?, active = ? WHERE id = ?").bind(name, phone, active, target.id),
    ...(active ? [] : [c.env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(target.id)]),
    ...(active || target.role !== "agent"
      ? []
      : [
          c.env.DB.prepare("UPDATE customers SET agent_id = NULL WHERE agent_id = ?").bind(target.id),
          c.env.DB.prepare("UPDATE users SET recruited_by = NULL WHERE recruited_by = ?").bind(target.id),
        ]),
  ]);
  return c.json({ ok: true });
});

users.patch("/:id/password", async (c) => {
  const target = await managed(c);
  const body = await check.body(c);
  const next = check.password(body);
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE users SET password_hash = ?, must_change = 1 WHERE id = ?").bind(await hashPassword(next), target.id),
    c.env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(target.id),
  ]);
  return c.json({ ok: true });
});

export default users;
