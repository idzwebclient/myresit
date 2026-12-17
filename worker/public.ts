/*! © Trulab Production. Developed by Trulab Studio Division. */
import { Hono } from "hono";
import { type App, fail } from "./auth";
import { serve } from "./files";
import { receiptDetail } from "./receipts";

const pub = new Hono<App>();

const KEYS = { item: "item_key", ic: "ic_key", still: "still_key", logo: "logo_key" } as const;

pub.get("/r/:token", async (c) => {
  const receipt: Record<string, unknown> = await receiptDetail(c.env.DB, "r.token = ?", c.req.param("token"));
  delete receipt.commission_sen;
  delete receipt.transfer_key;
  return c.json(receipt);
});

pub.get("/r/:token/:file", async (c) => {
  const column = KEYS[c.req.param("file") as keyof typeof KEYS];
  if (!column) fail(404, "Tidak dijumpai");
  const row = await c.env.DB.prepare(`SELECT ${column === "logo_key" ? "co.logo_key" : `r.${column}`} AS key FROM receipts r JOIN companies co ON co.id = r.company_id WHERE r.token = ?`)
    .bind(c.req.param("token"))
    .first<{ key: string | null }>();
  if (!row?.key) fail(404, "Tidak dijumpai");
  return serve(c.env, row.key, c.req.raw);
});

export default pub;
