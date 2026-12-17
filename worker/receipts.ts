/*! © Trulab Production. Developed by Trulab Studio Division. */
import { Hono } from "hono";
import { makeCode } from "../shared/codes";
import { isGlobal } from "../shared/roles";
import { type App, fail, hashPassword } from "./auth";
import * as check from "./check";
import { enabled, hasSql } from "./features";
import { stored } from "./files";
import { companyFor, receiptScope, repeatScope, workState } from "./scope";

const receipts = new Hono<App>();

const METALS = ["emas", "perak"] as const;
const OTHER = "Lain-lain";
const MAKERS = ["partner", "manager", "staff"];
const VOID_DAYS = 7;
const sen = (value: unknown) => Math.round(Number(value) * 100);

receipts.get("/branches", async (c) => {
  const company = await companyFor(c, c.req.query("company"));
  const [state, args] = workState(c.get("user"));
  const { results } = await c.env.DB.prepare(`SELECT b.id, b.name, b.code, b.state FROM branches b WHERE b.company_id = ? AND b.active = 1 AND ${state} ORDER BY b.state, b.name`)
    .bind(company, ...args)
    .all();
  return c.json(results);
});

receipts.get("/phones", async (c) => {
  if (!MAKERS.includes(c.get("user").role)) fail(403, "Tiada kebenaran");
  const company = await companyFor(c, c.req.query("company"));
  const digits = (c.req.query("q") ?? "").replace(/\D/g, "").slice(0, 11);
  if (digits.length < 3) return c.json([]);
  const { results } = await c.env.DB.prepare(
    `SELECT phone, name FROM customers WHERE company_id = ?1 AND phone LIKE ?2
     UNION SELECT phone, name FROM users WHERE company_id = ?1 AND role = 'agent' AND phone LIKE ?2
     ORDER BY phone LIMIT 6`,
  )
    .bind(company, `${digits}%`)
    .all<{ phone: string; name: string }>();
  const seen = new Set<string>();
  return c.json(results.filter((r) => !seen.has(r.phone) && seen.add(r.phone)));
});

const IC = "REPLACE(REPLACE(ic_no, '-', ''), ' ', '')";

receipts.get("/agent-ic", async (c) => {
  if (!MAKERS.includes(c.get("user").role)) fail(403, "Tiada kebenaran");
  const company = await companyFor(c, c.req.query("company"));
  const ic = (c.req.query("ic") ?? "").replace(/\D/g, "");
  const phone = (c.req.query("phone") ?? "").replace(/\D/g, "");
  if (ic.length !== 12 || !(await enabled(c.env.DB, company, "agent"))) return c.json(null);
  const agent = await c.env.DB.prepare(
    `SELECT u.name, u.phone, rc.name AS recruiter FROM users u
     LEFT JOIN users rc ON rc.id = u.recruited_by AND rc.role = 'agent' AND rc.active = 1
     WHERE u.company_id = ? AND u.role = 'agent' AND ${IC.replaceAll("ic_no", "u.ic_no")} = ? AND u.phone <> ?`,
  )
    .bind(company, ic, phone)
    .first();
  return c.json(agent);
});

receipts.get("/customer", async (c) => {
  if (!MAKERS.includes(c.get("user").role)) fail(403, "Tiada kebenaran");
  const company = await companyFor(c, c.req.query("company"));
  const phone = check.phone({ phone: c.req.query("phone") });
  const [seen, seenArgs] = repeatScope(c.get("user"));
  const customer = await c.env.DB.prepare(
    `SELECT cu.name, cu.ic_no, cu.address, a.name AS agent_name,
       (SELECT COUNT(*) FROM receipts r JOIN branches b ON b.id = r.branch_id WHERE r.customer_id = cu.id AND r.void_at IS NULL AND ${seen}) AS visits,
       (SELECT date(MAX(r.created_at), '+8 hours') FROM receipts r JOIN branches b ON b.id = r.branch_id WHERE r.customer_id = cu.id AND r.void_at IS NULL AND ${seen}) AS last_visit
     FROM customers cu JOIN companies co ON co.id = cu.company_id
     LEFT JOIN users a ON a.id = cu.agent_id AND a.active = 1 AND a.phone <> cu.phone AND ${hasSql("agent")}
     WHERE cu.company_id = ? AND cu.phone = ?`,
  )
    .bind(...seenArgs, ...seenArgs, company, phone)
    .first<{ name: string; ic_no: string | null; address: string | null; agent_name: string | null; visits: number; last_visit: string | null }>();
  if (customer?.agent_name || !(await enabled(c.env.DB, company, "agent"))) return c.json(customer);
  const seller = await c.env.DB.prepare(
    `SELECT u.name, u.ic_no, rc.name AS recruiter FROM users u
     LEFT JOIN users rc ON rc.id = u.recruited_by AND rc.role = 'agent' AND rc.active = 1
     WHERE u.company_id = ? AND u.phone = ? AND u.role = 'agent'`,
  )
    .bind(company, phone)
    .first<{ name: string; ic_no: string | null; recruiter: string | null }>();
  if (!seller) return c.json(customer);
  return c.json({ ...(customer ?? { name: seller.name, ic_no: seller.ic_no, address: "", visits: 0, last_visit: null }), agent_name: seller.recruiter });
});

receipts.get("/", async (c) => {
  const user = c.get("user");
  const company = await companyFor(c, c.req.query("company"));
  const [scope, args] = receiptScope(user);
  const [seen, seenArgs] = repeatScope(user, "r2", "b2");
  const term = (c.req.query("q") ?? "").trim().slice(0, 60);
  const like = `%${term.replace(/[%_]/g, "")}%`;
  const search = term ? "AND (r.number LIKE ? OR r.customer_name LIKE ? OR cu.phone LIKE ?)" : "";
  const { results } = await c.env.DB.prepare(
    `SELECT r.id, r.number, r.kind, r.paid_sen, r.gold_g, r.silver_g, datetime(r.created_at, '+8 hours') AS created_at,
       r.sent_customer_at, r.sent_agent_at, r.void_at,
       r.customer_name AS customer, cu.phone, b.name AS branch, s.name AS staff, a.name AS agent,
       (SELECT COUNT(*) FROM receipts r2 JOIN branches b2 ON b2.id = r2.branch_id WHERE r2.customer_id = r.customer_id AND r2.void_at IS NULL AND ${seen}) AS visits
     FROM receipts r
     JOIN branches b ON b.id = r.branch_id
     JOIN customers cu ON cu.id = r.customer_id
     JOIN users s ON s.id = r.staff_id
     LEFT JOIN users a ON a.id = r.agent_id
     WHERE r.company_id = ? AND ${scope} ${search}
     ORDER BY r.created_at DESC LIMIT 200`,
  )
    .bind(...seenArgs, company, ...args, ...(term ? [like, like, like] : []))
    .all();
  return c.json(results);
});

receipts.post("/", async (c) => {
  const user = c.get("user");
  if (!MAKERS.includes(user.role)) fail(403, "Peranan anda tidak boleh buat resit");
  const body = await check.body(c);
  const company = user.company_id!;
  const token = typeof body.token === "string" && /^[a-f0-9]{32}$/.test(body.token) ? body.token : crypto.randomUUID().replaceAll("-", "");
  const saved = () => c.env.DB.prepare("SELECT id FROM receipts WHERE token = ? AND company_id = ? AND staff_id = ?").bind(token, company, user.id).first<{ id: number }>();
  const earlier = await saved();
  if (earlier) return c.json({ id: earlier.id, new_agent: false });
  const kind = check.oneOf(body.kind, ["beli", "pajak"] as const, "Jenis resit");

  const branchId = check.id(body, "branch_id");
  const [state, stateArgs] = workState(user);
  const branch = branchId
    ? await c.env.DB.prepare(`SELECT 1 FROM branches b WHERE b.id = ? AND b.company_id = ? AND b.active = 1 AND ${state}`).bind(branchId, company, ...stateArgs).first()
    : null;
  if (!branch) fail(400, "Pilih cawangan dalam negeri anda");

  const customerBody = (body.customer ?? {}) as Record<string, unknown>;
  const phone = check.phone(customerBody);
  const name = check.name(customerBody, "name", "Nama pelanggan");
  const icNo = check.ic(customerBody);
  const address = check.nameOptional(customerBody, "address");
  const known = await c.env.DB.prepare("SELECT name, ic_no FROM customers WHERE company_id = ? AND phone = ?").bind(company, phone).first<{ name: string; ic_no: string | null }>();
  const digits = (ic: string | null) => (ic ?? "").replace(/\D/g, "");
  if (digits(known?.ic_no ?? null) && digits(known!.ic_no) !== digits(icNo) && customerBody.confirm_ic !== true)
    fail(409, `No. telefon ini sudah didaftar atas nama ${known!.name} dengan No. IC lain. Semak semula nombor telefon, atau sahkan pertukaran maklumat.`);

  const { results: allowed } = await c.env.DB.prepare("SELECT metal, name FROM purities WHERE company_id = ? AND active = 1").bind(company).all<{ metal: string; name: string }>();
  const rawItems = Array.isArray(body.items) ? (body.items as Record<string, unknown>[]) : [];
  if (!rawItems.length) fail(400, "Masukkan sekurang-kurangnya satu barang");
  if (rawItems.length > 8) fail(400, "Maksimum 8 barang satu resit");
  const items = rawItems.map((item) => {
    const metal = check.oneOf(item.metal, METALS, "Jenis logam");
    const weight = Math.round(Number(item.weight_g) * 100) / 100;
    if (!(weight > 0 && weight <= 100000)) fail(400, "Berat barang tidak sah");
    const amount = kind === "beli" ? sen(item.amount) : 0;
    if (kind === "beli" && !(amount > 0)) fail(400, "Jumlah harga barang wajib diisi");
    const picked = check.text(item, "purity", "Mutu", 20);
    const other = picked === OTHER;
    if (!other && !allowed.some((a) => a.metal === metal && a.name === picked)) fail(400, `Mutu ${picked} tiada dalam senarai`);
    const purity = other ? `${OTHER} (${check.name(item, "remark", "Keterangan mutu lain-lain", 60)})` : picked;
    return { metal, purity, weight, amount };
  });

  const total = (metal: string) => Math.round(items.filter((i) => i.metal === metal).reduce((a, i) => a + i.weight, 0) * 100) / 100;
  const redeem = kind === "pajak" ? sen(body.redeem) : 0;
  if (kind === "pajak" && !(redeem > 0)) fail(400, "Nilai tebus wajib diisi");
  const paid = kind === "pajak" ? sen(body.paid) : items.reduce((a, i) => a + i.amount, 0);
  if (!(paid > 0)) fail(400, kind === "pajak" ? "Bayaran kepada customer wajib diisi" : "Jumlah harga barang wajib diisi");
  const value = paid + redeem;
  const loan = 0;

  const method = check.oneOf(body.method, ["tunai", "bank", "campur"] as const, "Kaedah bayaran");
  const cash = method === "tunai" ? paid : method === "bank" ? 0 : sen(body.cash);
  const transfer = paid - cash;
  if (!Number.isFinite(cash) || cash < 0 || transfer < 0) fail(400, "Jumlah tunai tidak sah");
  const bank = transfer > 0
    ? [check.name(body, "bank_name", "Nama bank", 60), check.text(body, "bank_account", "No. akaun", 30).replace(/\s/g, ""), check.name(body, "bank_holder", "Nama pemegang akaun", 100)]
    : ["", "", ""];

  const keys = ["item_key", "ic_key", "video_key", "still_key"].map((k, i) => check.text(body, k, ["Gambar barang", "Gambar IC", "Video akuan", "Gambar video akuan"][i], 120));
  const transferKey = transfer > 0 ? check.text(body, "transfer_key", "Bukti bank transfer", 120) : null;
  const proof = [...keys, ...(transferKey ? [transferKey] : [])];
  if (!(await stored(c.env, company, proof))) fail(400, "Fail bukti tidak sah atau belum dimuat naik");

  const db = c.env.DB;
  const customer = (await db
    .prepare(
      `INSERT INTO customers (company_id, phone, name, ic_no, address, created_by) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (company_id, phone) DO UPDATE SET name = excluded.name, ic_no = excluded.ic_no, address = excluded.address
       RETURNING id, agent_id`,
    )
    .bind(company, phone, name, icNo, address, user.id)
    .first<{ id: number; agent_id: number | null }>())!;
  const customerId = customer.id;

  type Seller = { id: number; recruited_by: number | null; ic_no: string | null; phone: string };
  const byPhone = await db.prepare("SELECT id, recruited_by, ic_no, phone FROM users WHERE company_id = ? AND phone = ? AND role = 'agent'").bind(company, phone).first<Seller>();
  const seller = byPhone && digits(byPhone.ic_no) === digits(icNo)
    ? byPhone
    : await db.prepare(`SELECT id, recruited_by, ic_no, phone FROM users WHERE company_id = ? AND role = 'agent' AND ${IC} = ? AND phone <> ?`).bind(company, digits(icNo), phone).first<Seller>();
  const agentId = customer.agent_id && customer.agent_id !== seller?.id ? customer.agent_id : (seller?.recruited_by ?? null);
  const agent = agentId && (await enabled(db, company, "agent"))
    ? await db
        .prepare("SELECT id FROM users WHERE id = ? AND role = 'agent' AND active = 1")
        .bind(agentId)
        .first<{ id: number }>()
    : null;
  const rates = (await db.prepare("SELECT rate_gold, rate_silver FROM companies WHERE id = ?").bind(company).first<{ rate_gold: number; rate_silver: number }>())!;
  const gold = total("emas");
  const silver = total("perak");
  const commission = agent ? Math.round((Math.round(gold * 100) * rates.rate_gold + Math.round(silver * 100) * rates.rate_silver) / 100) : 0;

  const write = db.batch([
    db.prepare("UPDATE branches SET receipt_seq = receipt_seq + 1 WHERE id = ?").bind(branchId),
    db
      .prepare(
        `INSERT INTO receipts (company_id, branch_id, staff_id, customer_id, agent_id, recruiter_id, kind, gold_g, silver_g,
           value_sen, redeem_sen, loan_sen, paid_sen, cash_sen, transfer_sen, bank_name, bank_account, bank_holder,
           institution, commission_sen, override_sen, item_key, ic_key, video_key, still_key, transfer_key, note, token,
           customer_name, customer_ic, customer_address, number)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
           (SELECT co.code || '-' || b.code || '-' || printf('%06d', b.receipt_seq) FROM branches b JOIN companies co ON co.id = b.company_id WHERE b.id = ?))`,
      )
      .bind(
        company, branchId, user.id, customerId, agent?.id ?? null, null, kind, gold, silver,
        value, redeem, loan, paid, cash, transfer, ...bank, kind === "pajak" ? check.name(body, "institution", "Institusi") : "", commission, 0,
        ...keys, transferKey, check.optional(body, "note"), token, name, icNo, address, branchId,
      ),
    ...items.map((i) =>
      db
        .prepare("INSERT INTO receipt_items (receipt_id, metal, purity, weight_g, price_sen, amount_sen) VALUES ((SELECT id FROM receipts WHERE token = ?), ?, ?, ?, ?, ?)")
        .bind(token, i.metal, i.purity, i.weight, 0, i.amount),
    ),
  ]);
  try {
    await write;
  } catch (err) {
    const twin = String((err as Error).message).includes("UNIQUE") ? await saved() : null;
    if (twin) return c.json({ id: twin.id, new_agent: false });
    throw err;
  }

  const made = (await db.prepare("SELECT id FROM receipts WHERE token = ?").bind(token).first<{ id: number }>())!;
  if (seller && seller.phone !== phone)
    await db
      .prepare(
        `INSERT OR IGNORE INTO profile_changes (company_id, user_id, name, phone, reason)
         SELECT company_id, id, name, ?, 'Dikesan semasa buat resit: agent guna no. telefon baru' FROM users
         WHERE id = ? AND NOT EXISTS (SELECT 1 FROM users WHERE phone = ?)`,
      )
      .bind(phone, seller.id, phone)
      .run();
  const joined = (await enabled(db, company, "agent")) && (await enrol(db, { company, branchId, phone, name, icNo, recruiter: agent?.id ?? null, photo: keys[3], ic: keys[1], by: user.id }));
  return c.json({ id: made.id, new_agent: joined });
});

async function enrol(
  db: D1Database,
  p: { company: number; branchId: number | null; phone: string; name: string; icNo: string; recruiter: number | null; photo: string; ic: string; by: number },
) {
  if (await db.prepare(`SELECT 1 FROM users WHERE phone = ? OR (company_id = ? AND ${IC} = ?)`).bind(p.phone, p.company, p.icNo.replace(/\D/g, "")).first()) return false;
  const { results: taken } = await db.prepare("SELECT code FROM users WHERE company_id = ? AND code IS NOT NULL").bind(p.company).all<{ code: string }>();
  const row = await db
    .prepare(
      `INSERT INTO users (company_id, code, role, name, ic_no, phone, password_hash, must_change, state, branch_id, recruited_by, photo_key, ic_key, created_by)
       SELECT ?, ?, 'agent', ?, ?, ?, ?, 1, b.state, NULL, ?, ?, ?, ? FROM branches b WHERE b.id = ?
       ON CONFLICT DO NOTHING RETURNING id`,
    )
    .bind(
      p.company, makeCode(p.name, taken.map((t) => t.code)), p.name, p.icNo, p.phone, await hashPassword(p.icNo.replace(/\D/g, "").slice(-6)),
      p.recruiter, p.photo, p.ic, p.by, p.branchId,
    )
    .first();
  return !!row;
}

export async function receiptDetail(db: D1Database, where: string, ...args: unknown[]) {
  const receipt = await db
    .prepare(
      `SELECT r.id, r.number, r.kind, r.gold_g, r.silver_g, r.value_sen, r.redeem_sen, r.loan_sen, r.paid_sen,
         r.cash_sen, r.transfer_sen, r.bank_name, r.bank_account, r.bank_holder, r.institution, r.commission_sen,
         r.item_key, r.ic_key, r.video_key, r.still_key, r.transfer_key, r.note, r.token, r.sent_customer_at, r.sent_agent_at,
         datetime(r.created_at, '+8 hours') AS created_at,
         datetime(r.void_at, '+8 hours') AS void_at, r.void_reason, v.name AS void_by,
         co.name AS company, co.ssm, co.address AS company_address, co.phone AS company_phone, co.logo_key,
         b.name AS branch, b.address AS branch_address, b.phone AS branch_phone, b.state,
         s.name AS staff, s.code AS staff_code, r.customer_name AS customer, r.customer_ic AS ic_no, cu.phone, r.customer_address AS address,
         a.name AS agent, a.phone AS agent_phone,
         EXISTS (SELECT 1 FROM users ca WHERE ca.phone = cu.phone AND ca.company_id = r.company_id AND ca.role = 'agent' AND ca.active = 1) AS customer_agent
       FROM receipts r
       JOIN companies co ON co.id = r.company_id
       JOIN branches b ON b.id = r.branch_id
       JOIN users s ON s.id = r.staff_id
       JOIN customers cu ON cu.id = r.customer_id
       LEFT JOIN users a ON a.id = r.agent_id
       LEFT JOIN users v ON v.id = r.void_by
       WHERE ${where}`,
    )
    .bind(...args)
    .first<Record<string, unknown> & { id: number }>();
  if (!receipt) fail(404, "Resit tidak dijumpai");
  const { results } = await db.prepare("SELECT metal, purity, weight_g, price_sen, amount_sen FROM receipt_items WHERE receipt_id = ? ORDER BY id").bind(receipt.id).all();
  return { ...receipt, items: results };
}

receipts.get("/:id", async (c) => {
  const user = c.get("user");
  const [scope, args] = receiptScope(user);
  const company = isGlobal(user.role) ? "1 = 1" : "r.company_id = ?";
  const receipt: Record<string, unknown> & { id: number } = await receiptDetail(c.env.DB, `r.id = ? AND ${company} AND ${scope}`, Number(c.req.param("id")), ...(isGlobal(user.role) ? [] : [user.company_id]), ...args);
  if (user.role === "agent") delete receipt.transfer_key;
  const [seen, seenArgs] = repeatScope(user);
  const { results: history } = await c.env.DB.prepare(
    `SELECT b.name AS branch, b.state, COUNT(*) AS count, date(MAX(r.created_at), '+8 hours') AS last_visit
     FROM receipts r JOIN branches b ON b.id = r.branch_id
     WHERE r.customer_id = (SELECT customer_id FROM receipts WHERE id = ?) AND r.void_at IS NULL AND ${seen}
     GROUP BY b.id ORDER BY last_visit DESC`,
  )
    .bind(receipt.id, ...seenArgs)
    .all();
  return c.json({ ...receipt, history });
});

receipts.post("/:id/void", async (c) => {
  const user = c.get("user");
  const body = await check.body(c);
  const reason = check.text(body, "reason", "Sebab batal", 200);
  const id = Number(c.req.param("id"));
  const scope: Record<string, [string, unknown[]]> = {
    owner: ["1 = 1", []],
    admin: ["1 = 1", []],
    hq: ["r.company_id = ?", [user.company_id]],
    partner: [`b.partner_id = ? AND r.created_at > datetime('now', '-${VOID_DAYS} days')`, [user.id]],
    manager: [`r.branch_id = ? AND r.created_at > datetime('now', '-${VOID_DAYS} days')`, [user.branch_id]],
  };
  const rule = scope[user.role];
  if (!rule) fail(403, "Peranan anda tidak boleh batal resit");
  const row = await c.env.DB.prepare(
    `UPDATE receipts SET void_at = datetime('now'), void_by = ?, void_reason = ?
     WHERE void_at IS NULL AND id IN (SELECT r.id FROM receipts r JOIN branches b ON b.id = r.branch_id WHERE r.id = ? AND ${rule[0]}) RETURNING id`,
  )
    .bind(user.id, reason, id, ...rule[1])
    .first();
  if (!row) {
    const known = await c.env.DB.prepare("SELECT void_at FROM receipts WHERE id = ? AND (? OR company_id = ?)").bind(id, isGlobal(user.role) ? 1 : 0, user.company_id).first<{ void_at: string | null }>();
    if (known?.void_at) fail(409, "Resit ini sudah dibatalkan");
    fail(403, `Resit ini tidak boleh dibatalkan oleh anda. Manager dan partner hanya boleh batal dalam ${VOID_DAYS} hari; selepas itu minta HQ.`);
  }
  return c.json({ ok: true });
});

receipts.post("/:id/sent", async (c) => {
  const user = c.get("user");
  if (!["owner", "admin", "hq", "partner", "manager", "staff"].includes(user.role)) fail(403, "Tiada kebenaran");
  const body = await check.body(c);
  const column = check.oneOf(body.to, ["customer", "agent"] as const, "Penerima") === "customer" ? "sent_customer_at" : "sent_agent_at";
  const [scope, args] = receiptScope(user);
  await c.env.DB.prepare(
    `UPDATE receipts SET ${column} = COALESCE(${column}, datetime('now'))
     WHERE id IN (SELECT r.id FROM receipts r JOIN branches b ON b.id = r.branch_id WHERE r.id = ? AND (? OR r.company_id = ?) AND ${scope})`,
  )
    .bind(Number(c.req.param("id")), isGlobal(user.role) ? 1 : 0, user.company_id, ...args)
    .run();
  return c.json({ ok: true });
});

export default receipts;
