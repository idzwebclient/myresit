/*! © Trulab Production. Developed by Trulab Studio Division. */
import { Hono } from "hono";
import { type App, fail, requireUser } from "./auth";
import { companyFor } from "./scope";

const files = new Hono<App>();

const LIMITS: Record<string, number> = {
  "image/jpeg": 5,
  "image/png": 5,
  "image/webp": 5,
  "video/webm": 60,
  "video/mp4": 60,
  "video/quicktime": 60,
};

files.post("/", requireUser, async (c) => {
  const form = await c.req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) fail(400, "Tiada fail");
  const type = file.type.split(";")[0];
  const limit = LIMITS[type];
  if (!limit) fail(400, "Jenis fail tidak disokong");
  if (file.size > limit * 1024 * 1024) fail(400, `Fail terlalu besar (maksimum ${limit}MB)`);

  const folder = form.get("kind") === "logo" ? "logo" : `c${await companyFor(c, form.get("company"))}`;
  if (folder === "logo" && !["owner", "hq"].includes(c.get("user").role)) fail(403, "Tiada kebenaran");
  const key = `${folder}/${crypto.randomUUID()}`;
  await c.env.FILES.put(key, file.stream(), { httpMetadata: { contentType: type } });
  return c.json({ key });
});

files.get("/logo/:name", async (c) => serve(c.env, `logo/${c.req.param("name")}`, c.req.raw));

files.get("/:folder/:name", requireUser, async (c) => {
  const user = c.get("user");
  const folder = c.req.param("folder");
  if (user.role !== "owner" && folder !== `c${user.company_id}`) fail(404, "Tidak dijumpai");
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
