/*! © Trulab Production. Developed by Trulab Studio Division. */
import type { Context, Next } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { HTTPException } from "hono/http-exception";
import type { Role } from "../shared/roles";
import { hasSql } from "./features";

export type User = {
  id: number;
  code: string | null;
  company_id: number | null;
  role: Role;
  name: string;
  phone: string;
  ic_no: string;
  state: string | null;
  branch_id: number | null;
  photo_key: string | null;
  must_change: number;
};

export type App = { Bindings: Env; Variables: { user: User } };

const COOKIE = "sid";
const DAYS = 30;
const ROUNDS = 100_000;
const enc = new TextEncoder();

const b64 = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s: string) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));

async function derive(password: string, salt: Uint8Array, rounds: number) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  return crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: rounds }, key, 256);
}

export async function hashPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ROUNDS}$${b64(salt)}$${b64(await derive(password, salt, ROUNDS))}`;
}

export async function checkPassword(password: string, stored: string) {
  const [, rounds, salt, hash] = stored.split("$");
  const got = new Uint8Array(await derive(password, unb64(salt), Number(rounds)));
  const want = unb64(hash);
  if (got.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got[i] ^ want[i];
  return diff === 0;
}

const sha = async (s: string) => b64(await crypto.subtle.digest("SHA-256", enc.encode(s)));

export async function startSession(c: Context<App>, userId: number) {
  const token = b64(crypto.getRandomValues(new Uint8Array(32)));
  const expires = new Date(Date.now() + DAYS * 864e5);
  await c.env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
    .bind(await sha(token), userId, expires.toISOString())
    .run();
  setCookie(c, COOKIE, token, { httpOnly: true, secure: true, sameSite: "Lax", path: "/", expires });
}

export async function endSession(c: Context<App>) {
  const token = getCookie(c, COOKIE);
  if (token) await c.env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha(token)).run();
  deleteCookie(c, COOKIE, { path: "/" });
}

export async function currentUser(c: Context<App>) {
  const token = getCookie(c, COOKIE);
  if (!token) return null;
  return c.env.DB.prepare(
    `SELECT u.id, u.code, u.company_id, u.role, u.name, u.phone, u.ic_no, u.state, u.branch_id, u.photo_key, u.must_change
     FROM sessions s JOIN users u ON u.id = s.user_id
     LEFT JOIN companies co ON co.id = u.company_id
     WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1 AND (u.company_id IS NULL OR co.active = 1)
       AND (u.role <> 'agent' OR ${hasSql("agent")})`,
  )
    .bind(await sha(token), new Date().toISOString())
    .first<User>();
}

export async function requireUser(c: Context<App>, next: Next) {
  const user = await currentUser(c);
  if (!user) throw new HTTPException(401, { message: "Sila log masuk" });
  if (user.must_change && c.req.path !== "/api/password") throw new HTTPException(403, { message: "Sila tukar kata laluan dahulu" });
  c.set("user", user);
  await next();
}

export function fail(status: 400 | 403 | 404 | 409 | 429 | 502, message: string): never {
  throw new HTTPException(status, { message });
}
