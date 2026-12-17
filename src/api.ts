/*! © Trulab Production. Developed by Trulab Studio Division. */
import type { Role } from "../shared/roles";

export type Session = Omit<Me, "user"> & { user: Me["user"] | null };

export type Me = {
  user: { id: number; company_id: number | null; role: Role; name: string; phone: string; state: string | null; branch_id: number | null };
  company: { id: number; name: string; code: string; logo_key: string | null } | null;
  branch: { id: number; name: string; code: string } | null;
};

export type Company = { id: number; name: string; code: string; ssm: string; address: string; phone: string; logo_key: string | null; active: number };

export type Branch = {
  id: number;
  name: string;
  code: string;
  state: string;
  address: string;
  phone: string;
  partner_id: number | null;
  partner_name: string | null;
  manager_name: string | null;
};

export type Person = {
  id: number;
  role: Role;
  name: string;
  ic_no: string;
  phone: string;
  state: string | null;
  branch_id: number | null;
  branch_name: string | null;
  recruiter_name: string | null;
  photo_key: string | null;
  ic_key: string | null;
  active: number;
};

export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: init.method ?? (init.body || init.form ? "POST" : "GET"),
    headers: init.body ? { "content-type": "application/json" } : undefined,
    body: init.form ?? (init.body ? JSON.stringify(init.body) : undefined),
    credentials: "same-origin",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Ralat rangkaian");
  return data as T;
}

export const fileUrl = (key: string | null) => (key ? `/api/files/${key}` : "");

type Sums = { count: number; paid: number; gold: number; suasa: number; silver: number };
export type StatRow = Sums & { id?: number; name: string; code?: string; state?: string; manager?: string | null; role?: Role; branch?: string };

export type Stats = {
  totals: Sums & { value: number; redeem: number; pajak: number; commission: number };
  trend: { day: string; paid: number; count: number }[];
  states: StatRow[];
  branches: StatRow[];
  staff: StatRow[];
  options: { state: string; branch_id: number; branch_name: string; staff_id: number; staff_name: string }[];
};
