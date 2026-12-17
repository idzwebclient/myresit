/*! © Trulab Production. Developed by Trulab Studio Division. */
import { Hono } from "hono";
import { type App, fail } from "./auth";
import * as check from "./check";

const customers = new Hono<App>();

function agentOnly(role: string) {
  if (role !== "agent") fail(403, "Hanya agent boleh daftar customer");
}

customers.get("/", async (c) => {
  const user = c.get("user");
  agentOnly(user.role);
  const q = `%${(c.req.query("q") ?? "").trim()}%`;
  const { results } = await c.env.DB.prepare(
    `SELECT cu.id, cu.phone, cu.name, datetime(cu.created_at, '+8 hours') AS created_at,
       COUNT(r.id) AS receipts, COALESCE(SUM(r.gold_g + r.silver_g), 0) AS grams,
       COALESCE(SUM(r.commission_sen), 0) AS commission, datetime(MAX(r.created_at), '+8 hours') AS last_visit
     FROM customers cu LEFT JOIN receipts r ON r.customer_id = cu.id AND r.void_at IS NULL
     WHERE cu.company_id = ? AND cu.agent_id = ? AND (cu.phone LIKE ? OR cu.name LIKE ?)
     GROUP BY cu.id ORDER BY cu.created_at DESC LIMIT 500`,
  )
    .bind(user.company_id, user.id, q, q)
    .all();
  return c.json(results);
});

customers.post("/", async (c) => {
  const user = c.get("user");
  agentOnly(user.role);
  const body = await check.body(c);
  const phone = check.phone(body);
  const name = check.nameOptional(body, "name");
  if (phone === user.phone) fail(409, "Anda tidak boleh daftar nombor telefon sendiri sebagai customer");
  const existing = await c.env.DB.prepare(
    "SELECT cu.id, cu.agent_id, EXISTS (SELECT 1 FROM receipts r WHERE r.customer_id = cu.id) AS visited FROM customers cu WHERE cu.company_id = ? AND cu.phone = ?",
  )
    .bind(user.company_id, phone)
    .first<{ id: number; agent_id: number | null; visited: number }>();
  if (existing?.agent_id === user.id) fail(409, "Customer ini sudah dalam senarai anda");
  if (existing?.agent_id) fail(409, "No. telefon ini sudah didaftarkan oleh agent lain");
  if (existing?.visited) fail(409, "Customer ini sudah pernah berurusan di kedai tanpa agent");
  const row = existing
    ? await c.env.DB.prepare("UPDATE customers SET agent_id = ?, name = CASE WHEN name = '' THEN ? ELSE name END WHERE id = ? AND agent_id IS NULL RETURNING id")
        .bind(user.id, name, existing.id)
        .first()
    : await c.env.DB.prepare("INSERT INTO customers (company_id, phone, name, agent_id, created_by) VALUES (?, ?, ?, ?, ?) ON CONFLICT (company_id, phone) DO NOTHING RETURNING id")
        .bind(user.company_id, phone, name, user.id, user.id)
        .first();
  if (!row) fail(409, "No. telefon ini sudah didaftarkan oleh agent lain");
  return c.json(row);
});

export default customers;
