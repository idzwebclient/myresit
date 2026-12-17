/*! © Trulab Production. Developed by Trulab Studio Division. */
import { downloadZip } from "client-zip";
import { fileUrl, type ReceiptDetail } from "./api";

export type ReportRow = ReceiptDetail & {
  company_code: string;
  partner: string | null;
  recruiter: string | null;
  commission_sen: number;
  override_sen: number;
};

const METAL = { emas: "Emas", perak: "Perak" };
const KIND = { beli: "Belian", pajak: "Tebus surat pajak" };
const EXT: Record<string, string> = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png", "video/webm": "webm", "video/mp4": "mp4", "video/quicktime": "mov" };

export function phoneText(phone: string | null) {
  const d = (phone ?? "").replace(/\D/g, "");
  if (/^011\d{8}$/.test(d)) return `${d.slice(0, 3)}-${d.slice(3, 7)} ${d.slice(7)}`;
  if (/^01\d{8}$/.test(d)) return `${d.slice(0, 3)}-${d.slice(3, 6)} ${d.slice(6)}`;
  return phone ?? "";
}

export function icText(ic: string | null) {
  const d = (ic ?? "").replace(/\D/g, "");
  return d.length === 12 ? `${d.slice(0, 6)}-${d.slice(6, 8)}-${d.slice(8)}` : (ic ?? "");
}

const accountText = (account: string) => account.replace(/\D/g, "").replace(/(\d{4})(?=\d)/g, "$1 ");
const ringgit = (sen: number) => (sen / 100).toFixed(2);
const itemsText = (r: ReportRow) => r.items.map((i) => `${METAL[i.metal]} ${i.purity} ${i.weight_g}g`).join("; ");

function cell(value: unknown) {
  const text = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

const COLUMNS: [string, (r: ReportRow) => unknown][] = [
  ["No. resit", (r) => r.number],
  ["Tarikh", (r) => r.created_at.slice(0, 10)],
  ["Masa", (r) => r.created_at.slice(11, 16)],
  ["Jenis", (r) => KIND[r.kind]],
  ["Status", (r) => (r.void_at ? `Batal ${r.void_at.slice(0, 16)} oleh ${r.void_by ?? ""}: ${r.void_reason ?? ""}` : "Sah")],
  ["Syarikat", (r) => r.company],
  ["Negeri", (r) => r.state],
  ["Cawangan", (r) => r.branch],
  ["Partner", (r) => r.partner],
  ["Staff", (r) => r.staff],
  ["Kod staff", (r) => r.staff_code ?? ""],
  ["Agent", (r) => r.agent],
  ["Perekrut agent", (r) => r.recruiter],
  ["Customer", (r) => r.customer],
  ["No. telefon", (r) => phoneText(r.phone)],
  ["No. IC", (r) => icText(r.ic_no)],
  ["Alamat", (r) => r.address],
  ["Barang", itemsText],
  ["Emas (g)", (r) => r.gold_g.toFixed(2)],
  ["Perak (g)", (r) => r.silver_g.toFixed(2)],
  ["Institusi pajak", (r) => r.institution],
  ["Nilai tebus (RM)", (r) => ringgit(r.redeem_sen)],
  ["Dibayar kepada customer (RM)", (r) => ringgit(r.paid_sen)],
  ["Tunai (RM)", (r) => ringgit(r.cash_sen)],
  ["Bank transfer (RM)", (r) => ringgit(r.transfer_sen)],
  ["Bank", (r) => r.bank_name],
  ["No. akaun", (r) => accountText(r.bank_account)],
  ["Pemegang akaun", (r) => r.bank_holder],
  ["Komisen agent (RM)", (r) => ringgit(r.commission_sen)],
  ["Komisen perekrut (RM)", (r) => ringgit(r.override_sen)],
  ["Resit dihantar ke customer", (r) => (r.sent_customer_at ? "Ya" : "Belum")],
  ["Catatan", (r) => r.note],
];

export const toCsv = (rows: ReportRow[]) =>
  "﻿" + [COLUMNS.map(([h]) => cell(h)).join(","), ...rows.map((r) => COLUMNS.map(([, get]) => cell(get(r))).join(","))].join("\r\n");

export type ClaimRow = {
  claim_date: string;
  category: string;
  amount_sen: number;
  purpose: string;
  status: "pending" | "approved" | "rejected";
  remark: string;
  created_at: string;
  decided_at: string | null;
  company: string;
  claimant: string;
  claimant_role: string;
  phone: string;
  branch: string | null;
  state: string | null;
  decided_name: string | null;
};

const CLAIM_STATUS = { pending: "Menunggu", approved: "Lulus", rejected: "Tidak lulus" };

const CLAIM_COLUMNS: [string, (r: ClaimRow) => unknown][] = [
  ["Tarikh kos", (r) => r.claim_date],
  ["Syarikat", (r) => r.company],
  ["Negeri", (r) => r.state],
  ["Cawangan", (r) => r.branch],
  ["Pemohon", (r) => r.claimant],
  ["Jawatan", (r) => r.claimant_role],
  ["No. telefon", (r) => phoneText(r.phone)],
  ["Kategori", (r) => r.category],
  ["Tujuan", (r) => r.purpose],
  ["Jumlah (RM)", (r) => ringgit(r.amount_sen)],
  ["Status", (r) => CLAIM_STATUS[r.status]],
  ["Diputuskan oleh", (r) => r.decided_name],
  ["Tarikh keputusan", (r) => r.decided_at],
  ["Catatan / sebab", (r) => r.remark],
  ["Dihantar pada", (r) => r.created_at],
];

export const claimsCsv = (rows: ClaimRow[]) =>
  "\uFEFF" + [CLAIM_COLUMNS.map(([h]) => cell(h)).join(","), ...rows.map((r) => CLAIM_COLUMNS.map(([, get]) => cell(get(r))).join(","))].join("\r\n");

export function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const safe = (name: string) => name.replace(/[\\/:*?"<>|]/g, "-").trim() || "-";

function details(r: ReportRow) {
  return [
    `No. resit: ${r.number}`,
    `Jenis: ${KIND[r.kind]}`,
    `Tarikh: ${r.created_at}`,
    `Syarikat: ${r.company}`,
    `Cawangan: ${r.branch} (${r.state})`,
    `Partner: ${r.partner ?? "-"}`,
    `Staff: ${r.staff}${r.staff_code ? ` (${r.staff_code})` : ""}`,
    `Agent: ${r.agent ?? "-"}`,
    "",
    `Customer: ${r.customer}`,
    `No. telefon: ${phoneText(r.phone)}`,
    `No. IC: ${icText(r.ic_no)}`,
    `Alamat: ${r.address || "-"}`,
    "",
    "Barang:",
    ...r.items.map((i, n) => `  ${n + 1}. ${METAL[i.metal]} ${i.purity}, ${i.weight_g} g${r.kind === "beli" ? `, RM ${ringgit(i.amount_sen)}` : ""}`),
    "",
    ...(r.kind === "pajak" ? [`Institusi pajak: ${r.institution}`, `Nilai tebus: RM ${ringgit(r.redeem_sen)}`] : []),
    `Dibayar kepada customer: RM ${ringgit(r.paid_sen)}`,
    `Tunai: RM ${ringgit(r.cash_sen)}`,
    `Bank transfer: RM ${ringgit(r.transfer_sen)}${r.transfer_sen ? ` (${r.bank_name} ${accountText(r.bank_account)}, ${r.bank_holder})` : ""}`,
    `Catatan: ${r.note || "-"}`,
  ].join("\r\n");
}

export const estimateMb = (rows: ReportRow[], video: boolean) =>
  Math.max(1, Math.round(rows.reduce((mb, r) => mb + 0.75 + (r.transfer_key ? 0.25 : 0) + (video && r.video_key ? 3 : 0), 0)));

const fetchFile = async (key: string) => {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(fileUrl(key)).catch(() => null);
    if (res?.ok) return res;
  }
  return null;
};

export async function backup(rows: ReportRow[], video: boolean, allCompanies: boolean, onProgress: (done: number) => void) {
  const missing: string[] = [];
  async function* entries() {
    yield { name: "senarai-resit.csv", input: toCsv(rows) };
    for (const [n, r] of rows.entries()) {
      const folder = [allCompanies ? r.company : null, r.state, r.branch, r.number].filter(Boolean).map((p) => safe(p!)).join("/");
      yield { name: `${folder}/maklumat.txt`, input: details(r) };
      const media: [string, string | null | undefined][] = [
        ["gambar-barang", r.item_key],
        ["gambar-ic", r.ic_key],
        ["gambar-video-akuan", r.still_key],
        ["bukti-bank", r.transfer_key],
        ...(video ? ([["video-akuan", r.video_key]] as [string, string][]) : []),
      ];
      for (const [label, key] of media) {
        if (!key) continue;
        const res = await fetchFile(key);
        if (!res) {
          missing.push(`${folder}/${label}`);
          continue;
        }
        const ext = EXT[(res.headers.get("content-type") ?? "").split(";")[0]] ?? "bin";
        yield { name: `${folder}/${label}.${ext}`, input: res };
      }
      onProgress(n + 1);
    }
    if (missing.length) yield { name: "FAIL-TIDAK-DAPAT-DIMUAT-TURUN.txt", input: missing.join("\r\n") };
  }
  const blob = await downloadZip(entries()).blob();
  return { blob, missing: missing.length };
}
