/*! © Trulab Production. Developed by Trulab Studio Division. */
import type { Context } from "hono";
import { tidy } from "../shared/text";
import { fail } from "./auth";

type Body = Record<string, unknown>;

export async function body(c: Context): Promise<Body> {
  const data = await c.req.json();
  if (!data || typeof data !== "object" || Array.isArray(data)) fail(400, "Data tidak sah");
  return data as Body;
}

export function text(body: Body, key: string, label: string, max = 200) {
  const value = typeof body[key] === "string" ? (body[key] as string).trim() : "";
  if (!value) fail(400, `${label} wajib diisi`);
  if (value.length > max) fail(400, `${label} terlalu panjang`);
  return value;
}

export const name = (body: Body, key: string, label: string, max = 200) => tidy(text(body, key, label, max));

export const nameOptional = (body: Body, key: string, max = 300) => tidy(optional(body, key, max));

export function optional(body: Body, key: string, max = 300) {
  const value = typeof body[key] === "string" ? (body[key] as string).trim() : "";
  return value.slice(0, max);
}

export function phone(body: Body, key = "phone") {
  const value = text(body, key, "No. telefon").replace(/[\s-]/g, "").replace(/^\+?60/, "0");
  if (!/^01\d{8,9}$/.test(value)) fail(400, "No. telefon tidak sah (contoh: 0123456789)");
  return value;
}

export function ic(body: Body, key = "ic_no") {
  const value = text(body, key, "No. IC").replace(/\D/g, "");
  if (value.length !== 12) fail(400, "No. IC mesti 12 digit");
  return `${value.slice(0, 6)}-${value.slice(6, 8)}-${value.slice(8)}`;
}

export function password(body: Body, key = "password") {
  const value = typeof body[key] === "string" ? (body[key] as string) : "";
  if (value.length < 8) fail(400, "Kata laluan sekurang-kurangnya 8 aksara");
  return value;
}

export function code(body: Body, key: string, label: string, min: number, max: number) {
  const value = text(body, key, label).toUpperCase();
  if (!new RegExp(`^[A-Z0-9]{${min},${max}}$`).test(value)) fail(400, `${label} mesti ${min}-${max} huruf/nombor`);
  return value;
}

export function id(body: Body, key: string) {
  const value = Number(body[key]);
  return Number.isInteger(value) && value > 0 ? value : null;
}

export function oneOf<T extends string>(value: unknown, list: readonly T[], label: string) {
  if (!list.includes(value as T)) fail(400, `${label} tidak sah`);
  return value as T;
}
