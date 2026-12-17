/*! © Trulab Production. Developed by Trulab Studio Division. */
import { Hono } from "hono";
import { type App, fail, requireUser } from "./auth";
import { companyFor } from "./scope";

const files = new Hono<App>();

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE = 5 * 1024 * 1024;

files.post("/", requireUser, async (c) => {
  const form = await c.req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) fail(400, "Tiada fail");
  if (!IMAGE_TYPES.includes(file.type)) fail(400, "Jenis fail tidak disokong");
  if (file.size > MAX_IMAGE) fail(400, "Fail terlalu besar (maksimum 5MB)");

  const folder = form.get("kind") === "logo" ? "logo" : `c${await companyFor(c, form.get("company"))}`;
  if (folder === "logo" && !["owner", "hq"].includes(c.get("user").role)) fail(403, "Tiada kebenaran");
  const key = `${folder}/${crypto.randomUUID()}`;
  await c.env.FILES.put(key, file.stream(), { httpMetadata: { contentType: file.type } });
  return c.json({ key });
});

files.get("/logo/:name", async (c) => serve(c.env, `logo/${c.req.param("name")}`));

files.get("/:folder/:name", requireUser, async (c) => {
  const user = c.get("user");
  const folder = c.req.param("folder");
  if (user.role !== "owner" && folder !== `c${user.company_id}`) fail(404, "Tidak dijumpai");
  return serve(c.env, `${folder}/${c.req.param("name")}`);
});

async function serve(env: Env, key: string) {
  const object = await env.FILES.get(key);
  if (!object) fail(404, "Tidak dijumpai");
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("cache-control", "private, max-age=86400");
  return new Response(object.body, { headers });
}

export default files;
