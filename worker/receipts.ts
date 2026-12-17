/*! © Trulab Production. Developed by Trulab Studio Division. */
import { Hono } from "hono";
import { type App, fail } from "./auth";
import * as check from "./check";
import { companyFor, receiptScope } from "./scope";

const receipts = new Hono<App>();

const METALS = ["emas", "suasa", "perak"] as const;
const MAKERS = ["partner", "manager", "staff"];
const sen = (value: unknown) => Math.round(Number(value) * 100);

receipts.get("/branches", async (c) => {
  const company = await companyFor(c, c.req.query("company"));
  const { results } = await c.env.DB.prepare("SELECT id, name, code, state FROM branches WHERE company_id = ? AND active = 1 ORDER BY state, name").bind(company).all();
  return c.json(results);
});

receipts.get("/customer", async (c) => {
  const company = await companyFor(c, c.req.query("company"));
  const phone = check.phone({ phone: c.req.query("phone") });
  const customer = await c.env.DB.prepare(
    `SELECT cu.name, cu.ic_no, cu.address, a.name AS agent_name
     FROM customers cu LEFT JOIN users a ON a.id = cu.agent_id AND a.active = 1
     WHERE cu.company_id = ? AND cu.phone = ?`,
  )
    .bind(company, phone)
    .first();
  return c.json(customer);
});

receipts.get("/", async (c) => {
  const user = c.get("user");
  const company = await companyFor(c, c.req.query("company"));
  const [scope, args] = receiptScope(user);
  const { results } = await c.env.DB.prepare(
    `SELECT r.id, r.number, r.kind, r.paid_sen, r.gold_g, r.suasa_g, r.silver_g, r.created_at,
       cu.name AS customer, cu.phone, b.name AS branch, s.name AS staff, a.name AS agent
     FROM receipts r
     JOIN branches b ON b.id = r.branch_id
     JOIN customers cu ON cu.id = r.customer_id
     JOIN users s ON s.id = r.staff_id
     LEFT JOIN users a ON a.id = r.agent_id
     WHERE r.company_id = ? AND ${scope}
     ORDER BY r.created_at DESC LIMIT 200`,
  )
    .bind(company, ...args)
    .all();
  return c.json(results);
});

receipts.post("/", async (c) => {
  const user = c.get("user");
  if (!MAKERS.includes(user.role)) fail(403, "Peranan anda tidak boleh buat resit");
  const body = await check.body(c);
  const company = user.company_id!;
  const kind = check.oneOf(body.kind, ["beli", "pajak"] as const, "Jenis resit");

  const branchId = check.id(body, "branch_id");
  const branch = branchId ? await c.env.DB.prepare("SELECT 1 FROM branches WHERE id = ? AND company_id = ? AND active = 1").bind(branchId, company).first() : null;
  if (!branch) fail(400, "Pilih cawangan bertugas");

  const customerBody = (body.customer ?? {}) as Record<string, unknown>;
  const phone = check.phone(customerBody);
  const name = check.text(customerBody, "name", "Nama pelanggan");
  const icNo = check.ic(customerBody);
  const address = check.optional(customerBody, "address");

  const rawItems = Array.isArray(body.items) ? (body.items as Record<string, unknown>[]) : [];
  if (!rawItems.length || rawItems.length > 20) fail(400, "Masukkan sekurang-kurangnya satu barang");
  const items = rawItems.map((item) => {
    const metal = check.oneOf(item.metal, METALS, "Jenis logam");
    const weight = Math.round(Number(item.weight_g) * 100) / 100;
    if (!(weight > 0 && weight <= 100000)) fail(400, "Berat barang tidak sah");
    const price = sen(item.price);
    if (!(price >= 0)) fail(400, "Harga segram tidak sah");
    return { metal, purity: check.optional(item, "purity", 20), weight, price, amount: Math.round(weight * price) };
  });

  const total = (metal: string) => Math.round(items.filter((i) => i.metal === metal).reduce((a, i) => a + i.weight, 0) * 100) / 100;
  const value = items.reduce((a, i) => a + i.amount, 0);
  const loan = kind === "pajak" ? sen(body.loan) : 0;
  const redeem = kind === "pajak" ? sen(body.redeem) : 0;
  if (kind === "pajak" && !(redeem > 0)) fail(400, "Jumlah tebus wajib diisi");
  const paid = value - redeem;
  if (paid < 0) fail(400, "Nilai barang kurang daripada jumlah tebus");

  const method = check.oneOf(body.method, ["tunai", "bank", "campur"] as const, "Kaedah bayaran");
  const cash = method === "tunai" ? paid : method === "bank" ? 0 : sen(body.cash);
  const transfer = paid - cash;
  if (cash < 0 || transfer < 0) fail(400, "Jumlah tunai melebihi baki dibayar");
  const bank = transfer > 0
    ? [check.text(body, "bank_name", "Nama bank", 60), check.text(body, "bank_account", "No. akaun", 30).replace(/\s/g, ""), check.text(body, "bank_holder", "Nama pemegang akaun", 100)]
    : ["", "", ""];

  const keys = ["item_key", "ic_key", "video_key"].map((k, i) => check.text(body, k, ["Gambar barang", "Gambar IC", "Video akuan"][i], 120));
  if (keys.some((k) => !k.startsWith(`c${company}/`))) fail(400, "Fail bukti tidak sah");

  const db = c.env.DB;
  const existing = await db.prepare("SELECT id, agent_id FROM customers WHERE company_id = ? AND phone = ?").bind(company, phone).first<{ id: number; agent_id: number | null }>();
  const customerId = existing
    ? (await db.prepare("UPDATE customers SET name = ?, ic_no = ?, address = ? WHERE id = ? RETURNING id").bind(name, icNo, address, existing.id).first<{ id: number }>())!.id
    : (await db.prepare("INSERT INTO customers (company_id, phone, name, ic_no, address, created_by) VALUES (?, ?, ?, ?, ?, ?) RETURNING id").bind(company, phone, name, icNo, address, user.id).first<{ id: number }>())!.id;

  const agent = existing?.agent_id
    ? await db.prepare("SELECT id, recruited_by FROM users WHERE id = ? AND role = 'agent' AND active = 1").bind(existing.agent_id).first<{ id: number; recruited_by: number | null }>()
    : null;
  const rates = (await db.prepare("SELECT rate_gold, rate_suasa, rate_silver FROM companies WHERE id = ?").bind(company).first<{ rate_gold: number; rate_suasa: number; rate_silver: number }>())!;
  const gold = total("emas");
  const suasa = total("suasa");
  const silver = total("perak");
  const commission = agent ? Math.round(gold * rates.rate_gold + suasa * rates.rate_suasa + silver * rates.rate_silver) : 0;
  const override = agent?.recruited_by ? commission : 0;
  const token = crypto.randomUUID().replaceAll("-", "");

  await db.batch([
    db.prepare("UPDATE branches SET receipt_seq = receipt_seq + 1 WHERE id = ?").bind(branchId),
    db
      .prepare(
        `INSERT INTO receipts (company_id, branch_id, staff_id, customer_id, agent_id, recruiter_id, kind, gold_g, suasa_g, silver_g,
           value_sen, redeem_sen, loan_sen, paid_sen, cash_sen, transfer_sen, bank_name, bank_account, bank_holder,
           institution, commission_sen, override_sen, item_key, ic_key, video_key, note, token, number)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
           (SELECT co.code || b.code || '-' || printf('%06d', b.receipt_seq) FROM branches b JOIN companies co ON co.id = b.company_id WHERE b.id = ?))`,
      )
      .bind(
        company, branchId, user.id, customerId, agent?.id ?? null, agent?.recruited_by ?? null, kind, gold, suasa, silver,
        value, redeem, loan, paid, cash, transfer, ...bank, kind === "pajak" ? check.text(body, "institution", "Institusi") : "", commission, override,
        ...keys, check.optional(body, "note"), token, branchId,
      ),
    ...items.map((i) =>
      db
        .prepare("INSERT INTO receipt_items (receipt_id, metal, purity, weight_g, price_sen, amount_sen) VALUES ((SELECT id FROM receipts WHERE token = ?), ?, ?, ?, ?, ?)")
        .bind(token, i.metal, i.purity, i.weight, i.price, i.amount),
    ),
  ]);

  return c.json(await db.prepare("SELECT id, number, token FROM receipts WHERE token = ?").bind(token).first());
});

export default receipts;
