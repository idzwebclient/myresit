/*! © Trulab Production. Developed by Trulab Studio Division. */
import type { Feature } from "../shared/features";
import type { Role } from "../shared/roles";

export type Session = Omit<Me, "user"> & { user: Me["user"] | null };

export type Me = {
  user: { id: number; code: string | null; company_id: number | null; role: Role; name: string; phone: string; ic_no: string; state: string | null; branch_id: number | null; photo_key: string | null; must_change: number };
  company: { id: number; name: string; code: string; logo_key: string | null; features: Feature[]; pending_payouts: number } | null;
  branch: { id: number; name: string; code: string } | null;
};

export type Company = { id: number; name: string; code: string; ssm: string; address: string; phone: string; logo_key: string | null; active: number; features: Feature[]; demo: number };

export type Branch = {
  id: number;
  name: string;
  code: string;
  state: string;
  address: string;
  phone: string;
  partner_id: number | null;
  active: number;
  partner_name: string | null;
  manager_name: string | null;
};

export type Person = {
  id: number;
  code: string | null;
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

export const SIGNED_OUT = "signed-out";

const recent = new Map<string, unknown>();

export const peek = <T,>(path: string) => recent.get(path) as T | undefined;

export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  const method = init.method ?? (init.body || init.form ? "POST" : "GET");
  const res = await fetch(`/api${path}`, {
    method,
    headers: init.body ? { "content-type": "application/json" } : undefined,
    body: init.form ?? (init.body ? JSON.stringify(init.body) : undefined),
    credentials: "same-origin",
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) dispatchEvent(new Event(SIGNED_OUT));
  if (!res.ok) throw new Error(data.error ?? "Ralat rangkaian");
  if (path === "/logout" || path === "/login") recent.clear();
  else if (method === "GET") recent.set(path, data);
  return data as T;
}

export async function upload(file: Blob, company?: number | null, kind?: "logo" | "self") {
  const form = new FormData();
  form.append("file", file);
  if (kind) form.append("kind", kind);
  if (company) form.append("company", String(company));
  return (await api<{ key: string }>("/files", { form })).key;
}

export const fileUrl = (key: string | null) => (key ? `/api/files/${key}` : "");

export type ReceiptRow = {
  id: number;
  number: string;
  kind: "beli" | "pajak";
  paid_sen: number;
  gold_g: number;
  silver_g: number;
  created_at: string;
  customer: string;
  phone: string;
  branch: string;
  staff: string;
  staff_code: string | null;
  agent: string | null;
  sent_customer_at: string | null;
  sent_agent_at: string | null;
  void_at: string | null;
  visits: number;
};

export type ReceiptDetail = {
  id: number;
  history?: Visit[];
  number: string;
  kind: "beli" | "pajak";
  gold_g: number;
  silver_g: number;
  value_sen: number;
  redeem_sen: number;
  paid_sen: number;
  cash_sen: number;
  transfer_sen: number;
  bank_name: string;
  bank_account: string;
  bank_holder: string;
  institution: string;
  commission_sen?: number;
  item_key: string;
  ic_key: string;
  video_key: string;
  still_key: string | null;
  transfer_key?: string | null;
  note: string;
  token: string;
  sent_customer_at: string | null;
  sent_agent_at: string | null;
  created_at: string;
  void_at: string | null;
  void_reason: string | null;
  void_by: string | null;
  company: string;
  ssm: string;
  company_address: string;
  company_phone: string;
  logo_key: string | null;
  branch: string;
  branch_address: string;
  branch_phone: string;
  state: string;
  staff: string;
  staff_code: string | null;
  customer: string;
  ic_no: string;
  phone: string;
  address: string;
  agent: string | null;
  agent_phone: string | null;
  customer_agent: number;
  items: { metal: "emas" | "perak"; purity: string; weight_g: number; amount_sen: number }[];
};

export type Withdrawal = {
  id: number;
  amount_sen: number;
  bank_name: string;
  bank_account: string;
  bank_holder?: string;
  status: "pending" | "paid" | "rejected";
  reference: string;
  created_at: string;
  handled_at?: string | null;
  agent?: string;
  phone?: string;
  state?: string;
  handler?: string | null;
  payee_note?: string;
  proof_key?: string | null;
};

export type Wallet = {
  count: number;
  gold: number;
  silver: number;
  own: number;
  team: number;
  team_g: number;
  income: number;
  paid: number;
  pending: number;
  balance: number;
  history: Withdrawal[];
  downline: { id: number; name: string; phone: string; count: number; grams: number; earned: number }[];
};

export type Purity = { id: number; metal: "emas" | "perak"; name: string; percent: number; adjust_sen: number };

export type Prices = {
  updated_at: string;
  market: { gold_tael: number; silver_gram: number; upah: number };
  base: { emas: number; perak: number }; list: (Purity & { gram: number })[] };

export type Settings = { purities: Purity[]; rate_gold: number; rate_silver: number; gold_upah_sen: number };

type Sums = { count: number; paid: number; gold: number; silver: number };
export type StatRow = Sums & { id?: number; name: string; code?: string; state?: string; manager?: string | null; role?: Role; branch?: string };

export type Stats = {
  totals: Sums & { value: number; redeem: number; pajak: number; commission: number };
  trend: { day: string; paid: number; count: number }[];
  states: StatRow[];
  branches: StatRow[];
  staff: StatRow[];
  options: { state: string; branch_id: number; branch_name: string; staff_id: number; staff_name: string }[];
};

export type Visit = { branch: string; state: string; count: number; last_visit: string };
