/*! © Trulab Production. Developed by Trulab Studio Division. */
import { Hono } from "hono";
import { isGlobal } from "../shared/roles";
import { type App, fail, requireUser } from "./auth";
import { companyFor } from "./scope";

const files = new Hono<App>();

const LIMITS: Record<string, number> = {
  "image/jpeg": 2,
  "image/png": 2,
  "image/webp": 2,
  "video/webm": 15,
  "video/mp4": 15,
  "video/quicktime": 15,
};

files.post("/", requireUser, async (c) => {
  const form = await c.req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) fail(400, "Tiada fail");
  const type = file.type.split(";")[0];
  const limit = LIMITS[type];
  if (!limit) fail(400, "Jenis fail tidak disokong");
  if (file.size > limit * 1024 * 1024) fail(400, `Fail terlalu besar (maksimum ${limit}MB)`);

  const kind = form.get("kind");
  const own = c.get("user").company_id;
  const folder = kind === "logo" ? "logo" : kind === "self" ? (own ? `c${own}` : "u") : `c${await companyFor(c, form.get("company"))}`;
  if (folder === "logo" && !["owner", "admin", "hq"].includes(c.get("user").role)) fail(403, "Tiada kebenaran");
  const key = `${folder}/${crypto.randomUUID()}`;
  await c.env.FILES.put(key, file.stream(), { httpMetadata: { contentType: type } });
  return c.json({ key });
});

export async function stored(env: Env, company: number, keys: string[]) {
  if (keys.some((k) => !new RegExp(`^c${company}/[0-9a-f-]{36}$`).test(k))) return false;
  const found = await Promise.all(keys.map((k) => env.FILES.head(k)));
  return found.every(Boolean);
}

files.get("/logo/:name", async (c) => serve(c.env, `logo/${c.req.param("name")}`, c.req.raw));

files.get("/:folder/:name", requireUser, async (c) => {
  const user = c.get("user");
  const folder = c.req.param("folder");
  if (!isGlobal(user.role) && folder !== `c${user.company_id}`) fail(404, "Tidak dijumpai");
  return serve(c.env, `${folder}/${c.req.param("name")}`, c.req.raw);
});

export async function serve(env: Env, key: string, request: Request) {
  const object = await env.FILES.get(key, { range: request.headers });
  if (!object) fail(404, "Tidak dijumpai");
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("cache-control", "private, max-age=86400");
  headers.set("accept-ranges", "bytes");
  const range = object.range as { offset?: number; length?: number } | undefined;
  if (request.headers.has("range") && range) {
    const start = range.offset ?? 0;
    const end = start + (range.length ?? object.size - start) - 1;
    headers.set("content-range", `bytes ${start}-${end}/${object.size}`);
    return new Response(object.body, { status: 206, headers });
  }
  return new Response(object.body, { headers });
}

export default files;
