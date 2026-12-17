/*! © Trulab Production. Developed by Trulab Studio Division. */
import type { Context, Next } from "hono";
import type { Feature } from "../shared/features";
import { type App, fail } from "./auth";

export const hasSql = (feature: Feature, company = "co") => `EXISTS (SELECT 1 FROM json_each(${company}.features) WHERE value = '${feature}')`;

export async function enabled(db: D1Database, company: number | null, feature: Feature) {
  if (!company) return false;
  const row = await db.prepare(`SELECT ${hasSql(feature)} AS on_ FROM companies co WHERE co.id = ?`).bind(company).first<{ on_: number }>();
  return !!row?.on_;
}

export const needs = (feature: Feature) => async (c: Context<App>, next: Next) => {
  const user = c.get("user");
  if (!(await enabled(c.env.DB, user.company_id, feature))) fail(403, "Ciri ini tidak diaktifkan untuk syarikat anda");
  await next();
};
