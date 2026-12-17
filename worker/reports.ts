/*! © Trulab Production. Developed by Trulab Studio Division. */
import { type Context, Hono } from "hono";
import { isGlobal } from "../shared/roles";
import { type App, fail } from "./auth";

const reports = new Hono<App>();
const LIMIT = 3000;

reports.use(async (c, next) => {
  const role = c.get("user").role;
  if (!(isGlobal(role) || role === "hq")) fail(403, "Hanya HQ, admin dan owner");
  await next();
});

function companyOf(c: Context<App>, requested: string | undefined) {
  const user = c.get("user");
  if (!isGlobal(user.role)) return user.company_id!;
  return Number(requested) || 0;
}

reports.get("/options", async (c) => {
  const company = companyOf(c, c.req.query("company"));
  const where = company ? "company_id = ?" : "1 = 1";
  const args = company ? [company] : [];
  const db = c.env.DB;
  const [branches, people] = await Promise.all([
    db.prepare(`SELECT id, name, state, partner_id, company_id FROM branches WHERE ${where} ORDER BY state, name`).bind(...args).all(),
    db.prepare(`SELECT id, name, role, state, branch_id FROM users WHERE ${where} AND role IN ('partner', 'manager', 'staff', 'agent') ORDER BY name`).bind(...args).all(),
  ]);
  return c.json({ branches: branches.results, people: people.results });
});

reports.get("/receipts", async (c) => {
  const q = c.req.query();
  const company = companyOf(c, q.company);
  const from = /^\d{4}-\d{2}-\d{2}$/.test(q.from ?? "") ? q.from : null;
  const to = /^\d{4}-\d{2}-\d{2}$/.test(q.to ?? "") ? q.to : null;
  if (!from || !to || from > to) fail(400, "Pilih tarikh yang sah");

  const filters: [string, unknown][] = [
    ["datetime(r.created_at, '+8 hours') >= ?", `${from} 00:00:00`],
    ["datetime(r.created_at, '+8 hours') <= ?", `${to} 23:59:59`],
  ];
  if (company) filters.push(["r.company_id = ?", company]);
  if (q.state) filters.push(["b.state = ?", q.state]);
  const ids: [string, string][] = [["branch", "r.branch_id = ?"], ["partner", "b.partner_id = ?"], ["staff", "r.staff_id = ?"], ["agent", "r.agent_id = ?"]];
  for (const [key, sql] of ids) if (Number(q[key])) filters.push([sql, Number(q[key])]);
  if (q.kind === "beli" || q.kind === "pajak") filters.push(["r.kind = ?", q.kind]);

  const where = filters.map(([sql]) => sql).join(" AND ");
  const args = filters.map(([, value]) => value);
  const db = c.env.DB;
  const count = (await db.prepare(`SELECT COUNT(*) AS n FROM receipts r JOIN branches b ON b.id = r.branch_id WHERE ${where}`).bind(...args).first<{ n: number }>())!.n;
  if (count > LIMIT) fail(400, `Terlalu banyak resit (${count}). Kecilkan tempoh atau tambah penapis (maksimum ${LIMIT}).`);

  const { results } = await db
    .prepare(
      `SELECT r.id, r.number, r.kind, r.gold_g, r.silver_g, r.value_sen, r.redeem_sen, r.paid_sen,
         r.cash_sen, r.transfer_sen, r.bank_name, r.bank_account, r.bank_holder, r.institution, r.commission_sen, r.override_sen,
         r.item_key, r.ic_key, r.video_key, r.still_key, r.transfer_key, r.note, r.token, r.sent_customer_at, r.sent_agent_at,
         datetime(r.created_at, '+8 hours') AS created_at,
         datetime(r.void_at, '+8 hours') AS void_at, r.void_reason, v.name AS void_by,
         co.name AS company, co.code AS company_code, co.ssm, co.address AS company_address, co.phone AS company_phone, co.logo_key,
         b.name AS branch, b.address AS branch_address, b.phone AS branch_phone, b.state, p.name AS partner,
         s.name AS staff, s.code AS staff_code, r.customer_name AS customer, r.customer_ic AS ic_no, cu.phone, r.customer_address AS address,
         a.name AS agent, a.phone AS agent_phone, rc.name AS recruiter
       FROM receipts r
       JOIN companies co ON co.id = r.company_id
       JOIN branches b ON b.id = r.branch_id
       LEFT JOIN users p ON p.id = b.partner_id
       JOIN users s ON s.id = r.staff_id
       JOIN customers cu ON cu.id = r.customer_id
       LEFT JOIN users a ON a.id = r.agent_id
       LEFT JOIN users rc ON rc.id = r.recruiter_id
       LEFT JOIN users v ON v.id = r.void_by
       WHERE ${where}
       ORDER BY r.created_at`,
    )
    .bind(...args)
    .all<{ id: number }>();

  const items = results.length
    ? (
        await db
          .prepare(
            `SELECT i.receipt_id, i.metal, i.purity, i.weight_g, i.amount_sen FROM receipt_items i
             JOIN receipts r ON r.id = i.receipt_id JOIN branches b ON b.id = r.branch_id WHERE ${where} ORDER BY i.id`,
          )
          .bind(...args)
          .all<{ receipt_id: number; metal: string; purity: string; weight_g: number; amount_sen: number }>()
      ).results
    : [];
  const byReceipt = new Map<number, object[]>();
  for (const { receipt_id, ...item } of items) byReceipt.set(receipt_id, [...(byReceipt.get(receipt_id) ?? []), item]);
  return c.json(results.map((r) => ({ ...r, items: byReceipt.get(r.id) ?? [] })));
});

reports.get("/claims", async (c) => {
  const q = c.req.query();
  const company = companyOf(c, q.company);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(q.from ?? "") || !/^\d{4}-\d{2}-\d{2}$/.test(q.to ?? "") || q.from! > q.to!) fail(400, "Pilih tarikh yang sah");
  const filters: [string, unknown][] = [
    ["cl.claim_date >= ?", q.from],
    ["cl.claim_date <= ?", q.to],
  ];
  if (company) filters.push(["cl.company_id = ?", company]);
  if (q.state) filters.push(["COALESCE(b.state, u.state) = ?", q.state]);
  if (Number(q.branch)) filters.push(["cl.branch_id = ?", Number(q.branch)]);
  if (Number(q.partner)) filters.push(["(b.partner_id = ? OR cl.user_id = ?)", Number(q.partner)]);
  if (Number(q.staff)) filters.push(["cl.user_id = ?", Number(q.staff)]);
  const where = filters.map(([sql]) => sql).join(" AND ");
  const args = filters.flatMap(([sql, value]) => (sql.includes("OR cl.user_id") ? [value, value] : [value]));
  const { results } = await c.env.DB.prepare(
    `SELECT cl.claim_date, cl.category, cl.amount_sen, cl.purpose, cl.status, cl.remark, cl.receipt_key,
       datetime(cl.created_at, '+8 hours') AS created_at, datetime(cl.decided_at, '+8 hours') AS decided_at,
       co.name AS company, u.name AS claimant, u.role AS claimant_role, u.phone, b.name AS branch, COALESCE(b.state, u.state) AS state, d.name AS decided_name
     FROM claims cl
     JOIN companies co ON co.id = cl.company_id
     JOIN users u ON u.id = cl.user_id
     LEFT JOIN branches b ON b.id = cl.branch_id
     LEFT JOIN users d ON d.id = cl.decided_by
     WHERE ${where} ORDER BY cl.claim_date, cl.id LIMIT ${LIMIT + 1}`,
  )
    .bind(...args)
    .all();
  if (results.length > LIMIT) fail(400, `Terlalu banyak tuntutan. Kecilkan tempoh atau tambah penapis (maksimum ${LIMIT}).`);
  return c.json(results);
});

export default reports;
