# myrisit

Sistem resit digital untuk kedai beli emas, suasa, perak dan surat pajak, dengan pengurusan syarikat, cawangan, staff dan agent.

Developed by Trulab Studio Division of Trulab Production.

## Struktur

```
src/        Paparan (React)
worker/     Server API (Cloudflare Workers + Hono)
shared/     Peranan dan senarai negeri, dikongsi paparan dan server
migrations/ Skema database D1
public/     Fail statik
```

## Jalankan secara lokal

```bash
npm install
cp .dev.vars.example .dev.vars
npm run db:local
npm run dev
```

Buka http://localhost:5173 dan daftar Owner pertama menggunakan `SETUP_KEY` dalam `.dev.vars`.

## Deploy ke Cloudflare

```bash
npx wrangler d1 create myrisit
npx wrangler r2 bucket create myrisit-files
npx wrangler secret put SETUP_KEY
npm run db:remote
npm run deploy
```

Masukkan `database_id` daripada `d1 create` ke dalam `wrangler.jsonc`.
