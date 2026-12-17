/*! © Trulab Production. Developed by Trulab Studio Division. */
const AGE = 2 * 864e5;
const PAGES = 156;
const MAX_DELETE = 1000;
const KEY = /^(c\d+|logo)\/[0-9a-f-]{36}$/;

const USED = `SELECT k FROM (
    SELECT item_key AS k FROM receipts
    UNION ALL SELECT ic_key FROM receipts
    UNION ALL SELECT video_key FROM receipts
    UNION ALL SELECT still_key FROM receipts
    UNION ALL SELECT transfer_key FROM receipts
    UNION ALL SELECT photo_key FROM users
    UNION ALL SELECT ic_key FROM users
    UNION ALL SELECT receipt_key FROM claims
    UNION ALL SELECT logo_key FROM companies
  ) WHERE k IN (SELECT value FROM json_each(?))`;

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
