/*! © Trulab Production. Developed by Trulab Studio Division. */
import { type Context, Hono } from "hono";
import { type App, fail } from "./auth";
import * as check from "./check";
import { stored } from "./files";
import { needs } from "./features";
import { RELATIONS } from "../shared/heirs";

const wallet = new Hono<App>();

const BALANCE = `(SELECT COALESCE(SUM(CASE WHEN agent_id = :me THEN commission_sen ELSE 0 END), 0) + COALESCE(SUM(CASE WHEN recruiter_id = :me THEN override_sen ELSE 0 END), 0)
   FROM receipts WHERE (agent_id = :me OR recruiter_id = :me) AND void_at IS NULL)
 - (SELECT COALESCE(SUM(amount_sen), 0) FROM withdrawals WHERE agent_id = :me AND status <> 'rejected')`;

const balanceSql = (me: number) => BALANCE.replaceAll(":me", String(me));

wallet.get("/", needs("agent"), async (c) => {
  const user = c.get("user");
  if (user.role !== "agent") fail(403, "Untuk agent sahaja");
  const me = user.id;
  const [earned, money, history, team] = await c.env.DB.batch([
    c.env.DB.prepare(
      `SELECT COUNT(CASE WHEN agent_id = ?1 THEN 1 END) AS count,
         COALESCE(SUM(CASE WHEN agent_id = ?1 THEN gold_g END), 0) AS gold,
         COALESCE(SUM(CASE WHEN agent_id = ?1 THEN silver_g END), 0) AS silver,
         COALESCE(SUM(CASE WHEN agent_id = ?1 THEN commission_sen END), 0) AS own,
         COALESCE(SUM(CASE WHEN recruiter_id = ?1 THEN override_sen END), 0) AS team,
         COALESCE(SUM(CASE WHEN recruiter_id = ?1 THEN gold_g + silver_g END), 0) AS team_g
       FROM receipts WHERE (agent_id = ?1 OR recruiter_id = ?1) AND void_at IS NULL`,
    ).bind(me),
    c.env.DB.prepare(
      `SELECT COALESCE(SUM(CASE WHEN status = 'paid' THEN amount_sen END), 0) AS paid,
         COALESCE(SUM(CASE WHEN status = 'pending' THEN amount_sen END), 0) AS pending
       FROM withdrawals WHERE agent_id = ?`,
    ).bind(me),
    c.env.DB.prepare(
      `SELECT id, amount_sen, bank_name, bank_account, status, reference, datetime(created_at, '+8 hours') AS created_at
       FROM withdrawals WHERE agent_id = ? ORDER BY id DESC LIMIT 50`,
    ).bind(me),
    c.env.DB.prepare(
      `SELECT u.id, u.name, u.phone, COUNT(r.id) AS count,
         COALESCE(SUM(r.gold_g + r.silver_g), 0) AS grams, COALESCE(SUM(r.override_sen), 0) AS earned
       FROM users u LEFT JOIN receipts r ON r.agent_id = u.id AND r.recruiter_id = u.recruited_by AND r.void_at IS NULL
       WHERE u.recruited_by = ? AND u.role = 'agent' GROUP BY u.id ORDER BY earned DESC, u.name`,
    ).bind(me),
  ]);
  const e = earned.results[0] as Record<string, number>;
  const m = money.results[0] as Record<string, number>;
  return c.json({ ...e, income: e.own + e.team, ...m, balance: e.own + e.team - m.paid - m.pending, history: history.results, downline: team.results });
});

wallet.post("/withdraw", needs("agent"), async (c) => {
  const user = c.get("user");
  if (user.role !== "agent") fail(403, "Untuk agent sahaja");
  const body = await check.body(c);
  const amount = Math.round(Number(body.amount) * 100);
  if (!(amount >= 1000)) fail(400, "Jumlah minimum RM10");
  const bank = [check.name(body, "bank_name", "Nama bank", 60), check.text(body, "bank_account", "No. akaun", 30).replace(/\s/g, ""), check.name(body, "bank_holder", "Nama pemegang akaun", 100)];
  const row = await c.env.DB.prepare(
    `INSERT INTO withdrawals (company_id, agent_id, amount_sen, bank_name, bank_account, bank_holder)
     SELECT ?, ?, ?, ?, ?, ? WHERE (${balanceSql(user.id)}) >= ? RETURNING id`,
  )
    .bind(user.company_id, user.id, amount, ...bank, amount)
    .first();
  if (!row) fail(400, "Jumlah melebihi baki yang boleh dikeluarkan");
  return c.json(row);
});

wallet.get("/requests", async (c) => {
  const user = c.get("user");
  if (user.role !== "hq") fail(403, "Hanya HQ boleh urus withdraw");
  const company = user.company_id;
  const { results } = await c.env.DB.prepare(
    `SELECT w.id, w.amount_sen, w.bank_name, w.bank_account, w.bank_holder, w.status, w.reference, w.payee_note, w.proof_key,
       datetime(w.created_at, '+8 hours') AS created_at, datetime(w.handled_at, '+8 hours') AS handled_at,
       a.name AS agent, a.phone, a.state, h.name AS handler
     FROM withdrawals w JOIN users a ON a.id = w.agent_id LEFT JOIN users h ON h.id = w.handled_by
     WHERE w.company_id = ? ORDER BY w.status <> 'pending', w.id DESC LIMIT 200`,
  )
    .bind(company)
    .all();
  return c.json(results);
});

wallet.patch("/requests/:id", async (c) => {
  const user = c.get("user");
  if (user.role !== "hq") fail(403, "Hanya HQ boleh urus withdraw");
  const body = await check.body(c);
  const status = check.oneOf(body.status, ["paid", "rejected"] as const, "Status");
  const reference = status === "paid" ? check.text(body, "reference", "No. rujukan bayaran", 60) : check.optional(body, "reference", 120);
  const row = await c.env.DB.prepare(
    `UPDATE withdrawals SET status = ?, reference = ?, handled_by = ?, handled_at = datetime('now')
     WHERE id = ? AND company_id = ? AND status = 'pending' RETURNING id`,
  )
    .bind(status, reference, user.id, Number(c.req.param("id")), user.company_id)
    .first();
  if (!row) fail(404, "Permohonan tidak dijumpai atau sudah diurus");
  return c.json(row);
});

async function companyAgent(c: Context<App>) {
  const user = c.get("user");
  if (user.role !== "hq") fail(403, "Hanya HQ boleh bayar baki agent");
  const agent = await c.env.DB.prepare("SELECT id, name, active FROM users WHERE id = ? AND role = 'agent' AND company_id = ?")
    .bind(Number(c.req.param("id")), user.company_id)
    .first<{ id: number; name: string; active: number }>();
  if (!agent) fail(404, "Agent tidak dijumpai");
  return agent;
}

wallet.get("/agent/:id", async (c) => {
  const agent = await companyAgent(c);
  const [balance, heirs] = await Promise.all([
    c.env.DB.prepare(`SELECT ${balanceSql(agent.id)} AS balance, (SELECT COALESCE(SUM(amount_sen), 0) FROM withdrawals WHERE agent_id = ? AND status = 'pending') AS pending`)
      .bind(agent.id)
      .first<{ balance: number; pending: number }>(),
    c.env.DB.prepare("SELECT name, ic_no, relation, phone FROM heirs WHERE user_id = ? ORDER BY id").bind(agent.id).all(),
  ]);
  return c.json({ ...balance, active: agent.active, heirs: heirs.results });
});

wallet.post("/agent/:id/pay", async (c) => {
  const agent = await companyAgent(c);
  if (agent.active) fail(400, "Agent masih aktif. Dia boleh mohon withdraw sendiri.");
  const user = c.get("user");
  const body = await check.body(c);
  const amount = Math.round(Number(body.amount) * 100);
  if (!(amount > 0)) fail(400, "Jumlah tidak sah");
  const heir = check.oneOf(body.payee, ["agent", "heir"] as const, "Dibayar kepada") === "heir";
  const who = heir
    ? `Waris: ${check.name(body, "payee_name", "Nama penerima", 100)} (${check.oneOf(body.relation, RELATIONS, "Hubungan")}, IC ${check.ic(body, "payee_ic")})`
    : "Dibayar kepada agent sendiri";
  const note = check.optional(body, "note", 200);
  const bank = [check.name(body, "bank_name", "Nama bank", 60), check.text(body, "bank_account", "No. akaun", 30).replace(/\s/g, ""), check.name(body, "bank_holder", "Nama pemegang akaun", 100)];
  const reference = check.text(body, "reference", "No. rujukan bayaran", 60);
  const proof = check.text(body, "proof_key", "Gambar dokumen", 120);
  if (!(await stored(c.env, user.company_id!, [proof]))) fail(400, "Gambar dokumen tidak sah atau belum dimuat naik");
  const row = await c.env.DB.prepare(
    `INSERT INTO withdrawals (company_id, agent_id, amount_sen, bank_name, bank_account, bank_holder, status, reference, handled_by, handled_at, payee_note, proof_key)
     SELECT ?, ?, ?, ?, ?, ?, 'paid', ?, ?, datetime('now'), ?, ? WHERE (${balanceSql(agent.id)}) >= ? RETURNING id`,
  )
    .bind(user.company_id, agent.id, amount, ...bank, reference, user.id, note ? `${who} · ${note}` : who, proof, amount)
    .first();
  if (!row) fail(400, "Jumlah melebihi baki agent");
  return c.json(row);
});

export default wallet;
