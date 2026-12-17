/*! © Trulab Production. Developed by Trulab Studio Division. */
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { type App, requireUser } from "./auth";
import branches from "./branches";
import changes from "./changes";
import claims from "./claims";
import { cleanup } from "./cleanup";
import companies from "./companies";
import customers from "./customers";
import { needs } from "./features";
import files from "./files";
import heirs from "./heirs";
import pub from "./public";
import receipts from "./receipts";
import reports from "./reports";
import session from "./session";
import settings from "./settings";
import stats from "./stats";
import users from "./users";
import wallet from "./wallet";

const app = new Hono<App>().basePath("/api");

app.use(async (c, next) => {
  await next();
  c.header("x-rev", "747020313536");
  c.header("cache-control", c.res.headers.get("cache-control") ?? "no-store");
});

app.route("/", session);
app.route("/files", files);
app.route("/public", pub);
app.use("/companies/*", requireUser);
app.use("/branches/*", requireUser);
app.use("/users/*", requireUser);
app.use("/stats/*", requireUser);
app.use("/receipts/*", requireUser);
app.use("/wallet/*", requireUser);
app.use("/settings/*", requireUser);
app.use("/customers/*", requireUser, needs("agent"));
app.use("/reports/*", requireUser);
app.use("/claims/*", requireUser);
app.use("/changes/*", requireUser);
app.use("/heirs/*", requireUser);
app.route("/companies", companies);
app.route("/branches", branches);
app.route("/users", users);
app.route("/stats", stats);
app.route("/receipts", receipts);
app.route("/wallet", wallet);
app.route("/settings", settings);
app.route("/customers", customers);
app.route("/reports", reports);
app.route("/claims", claims);
app.route("/changes", changes);
app.route("/heirs", heirs);

app.notFound((c) => c.json({ error: "Tidak dijumpai" }, 404));
app.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
  if (err instanceof SyntaxError) return c.json({ error: "Data tidak sah" }, 400);
  if (String(err.message).includes("users_one_manager")) return c.json({ error: "Cawangan ini sudah ada manager aktif" }, 409);
  if (String(err.message).includes("UNIQUE constraint failed")) return c.json({ error: "Data ini sudah wujud. Cuba lagi." }, 409);
  console.error(err);
  return c.json({ error: "Ralat sistem. Cuba lagi." }, 500);
});

export default {
  fetch: app.fetch,
  scheduled: (_event, env, ctx) => ctx.waitUntil(cleanup(env)),
} satisfies ExportedHandler<Env>;
