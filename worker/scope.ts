/*! © Trulab Production. Developed by Trulab Studio Division. */
import type { Context } from "hono";
import { type App, fail } from "./auth";

export async function companyFor(c: Context<App>, requested: unknown) {
  const user = c.get("user");
  if (user.role !== "owner") return user.company_id!;
  const id = Number(requested);
  if (!id || !(await c.env.DB.prepare("SELECT 1 FROM companies WHERE id = ?").bind(id).first())) fail(400, "Pilih syarikat");
  return id;
}

export function branchFilter(c: Context<App>) {
  const user = c.get("user");
  if (user.role === "partner") return { sql: "b.partner_id = ?", args: [user.id] };
  if (user.role === "manager" || user.role === "staff") return { sql: "b.id = ?", args: [user.branch_id] };
  if (user.role === "agent") return { sql: "b.state = ?", args: [user.state] };
  return { sql: "1 = 1", args: [] };
}
