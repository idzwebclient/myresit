/*! © Trulab Production. Developed by Trulab Studio Division. */
const AGE = 2 * 864e5;
const PAGES = 156;
const MAX_DELETE = 1000;
const KEY = /^(c\d+|logo|u)\/[0-9a-f-]{36}$/;

const SOURCES = [
  ["receipts", "item_key"],
  ["receipts", "ic_key"],
  ["receipts", "video_key"],
  ["receipts", "still_key"],
  ["receipts", "transfer_key"],
  ["users", "photo_key"],
  ["users", "ic_key"],
  ["claims", "receipt_key"],
  ["companies", "logo_key"],
  ["withdrawals", "proof_key"],
];

const USED = `SELECT value AS k FROM json_each(?) WHERE ${SOURCES.map(([table, column]) => `value IN (SELECT ${column} FROM ${table})`).join(" OR ")}`;

export async function cleanup(env: Env) {
  const db = env.DB;
  const saved = await db.prepare("SELECT cursor FROM cleanup_state WHERE id = 1").first<{ cursor: string | null }>();
  let cursor = saved?.cursor || undefined;
  const cutoff = Date.now() - AGE;
  const unused: string[] = [];

  for (let page = 0; page < PAGES && unused.length < MAX_DELETE; page++) {
    const list = await env.FILES.list({ cursor, limit: 1000 });
    const old = list.objects.filter((o) => KEY.test(o.key) && o.uploaded.getTime() < cutoff).map((o) => o.key);
    if (old.length) {
      const { results } = await db.prepare(USED).bind(JSON.stringify(old)).all<{ k: string }>();
      const used = new Set(results.map((r) => r.k));
      unused.push(...old.filter((k) => !used.has(k)));
    }
    cursor = list.truncated ? list.cursor : undefined;
    if (!cursor) break;
  }

  const doomed = unused.slice(0, MAX_DELETE);
  if (doomed.length) await env.FILES.delete(doomed);
  await db
    .prepare("INSERT INTO cleanup_state (id, cursor) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET cursor = excluded.cursor")
    .bind(cursor ?? null)
    .run();
}
