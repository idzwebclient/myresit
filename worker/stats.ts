/*! © Trulab Production. Developed by Trulab Studio Division. */
import { Hono } from "hono";
import type { App, User } from "./auth";
import { companyFor } from "./scope";

const stats = new Hono<App>();

const LOCAL = "datetime(r.created_at, '+8 hours')";
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const SUMS = `COUNT(*) AS count, COALESCE(SUM(r.paid_sen), 0) AS paid, COALESCE(SUM(r.gold_g), 0) AS gold,
  COALESCE(SUM(r.suasa_g), 0) AS suasa, COALESCE(SUM(r.silver_g), 0) AS silver`;

function roleScope(user: User): [string, unknown[]] {
  if (user.role === "partner") return ["b.partner_id = ?", [user.id]];
  if (user.role === "manager") return ["r.branch_id = ?", [user.branch_id]];
  if (user.role === "staff") return ["r.staff_id = ?", [user.id]];
  if (user.role === "agent") return ["(r.agent_id = ? OR r.recruiter_id = ?)", [user.id, user.id]];
  return ["1 = 1", []];
}

stats.get("/", async (c) => {
  const user = c.get("user");
  const q = c.req.query();
  const company = await companyFor(c, q.company);
  const [scopeSql, scopeArgs] = roleScope(user);

  const base = ["r.company_id = ?", scopeSql];
  const baseArgs: unknown[] = [company, ...scopeArgs];
  const where = [...base];
  const args = [...baseArgs];
  const add = (sql: string, value: unknown) => {
    where.push(sql);
    args.push(value);
  };
  if (DAY.test(q.from ?? "")) add(`date(${LOCAL}) >= ?`, q.from);
  if (DAY.test(q.to ?? "")) add(`date(${LOCAL}) <= ?`, q.to);
  if (q.state) add("b.state = ?", q.state);
  if (Number(q.branch)) add("r.branch_id = ?", Number(q.branch));
  if (Number(q.staff)) add("r.staff_id = ?", Number(q.staff));

  const from = "FROM receipts r JOIN branches b ON b.id = r.branch_id";
  const filtered = `${from} WHERE ${where.join(" AND ")}`;
  const scoped = `${from} WHERE ${base.join(" AND ")}`;
  const commission =
    user.role === "agent"
      ? `COALESCE(SUM(CASE WHEN r.agent_id = ${user.id} THEN r.commission_sen ELSE 0 END) + SUM(CASE WHEN r.recruiter_id = ${user.id} THEN r.override_sen ELSE 0 END), 0)`
      : "COALESCE(SUM(r.commission_sen + r.override_sen), 0)";
  const db = c.env.DB;

  const [totals, trend, states, branches, staff, options] = await db.batch([
    db
      .prepare(
        `SELECT ${SUMS}, COALESCE(SUM(r.value_sen), 0) AS value, COALESCE(SUM(r.redeem_sen), 0) AS redeem,
           SUM(r.kind = 'pajak') AS pajak, ${commission} AS commission ${filtered}`,
      )
      .bind(...args),
    db.prepare(`SELECT date(${LOCAL}) AS day, COUNT(*) AS count, SUM(r.paid_sen) AS paid ${filtered} GROUP BY day ORDER BY day`).bind(...args),
    db.prepare(`SELECT b.state AS name, ${SUMS} ${filtered} GROUP BY b.state ORDER BY paid DESC`).bind(...args),
    db
      .prepare(
        `SELECT b.id, b.name, b.code, b.state, ${SUMS},
           (SELECT name FROM users m WHERE m.branch_id = b.id AND m.role = 'manager' AND m.active = 1) AS manager
         ${filtered} GROUP BY b.id ORDER BY paid DESC`,
      )
      .bind(...args),
    db
      .prepare(
        `SELECT s.id, s.name, s.role, b.name AS branch, ${SUMS}
         ${filtered.replace(from, `${from} JOIN users s ON s.id = r.staff_id`)} GROUP BY s.id ORDER BY paid DESC`,
      )
      .bind(...args),
    db
      .prepare(
        `SELECT DISTINCT b.state, b.id AS branch_id, b.name AS branch_name, s.id AS staff_id, s.name AS staff_name
         ${scoped.replace(from, `${from} JOIN users s ON s.id = r.staff_id`)} ORDER BY b.state, b.name, s.name`,
      )
      .bind(...baseArgs),
  ]);

  return c.json({
    totals: totals.results[0],
    trend: trend.results,
    states: states.results,
    branches: branches.results,
    staff: staff.results,
    options: options.results,
  });
});

export default stats;
