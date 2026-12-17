/*! © Trulab Production. Developed by Trulab Studio Division. */
import { type FormEvent, useEffect, useRef, useState } from "react";
import { api, peek, type Visit, fileUrl, type Me, type Purity, type ReceiptDetail, type ReceiptRow, type Settings } from "../api";
import { isGlobal, type Role } from "../../shared/roles";
import { count, dateOf, grams, rm, rmSen } from "../format";
import { useFeature } from "../features";
import { Icon } from "../icons";
import ReceiptView, { waLink } from "../ReceiptView";
import { Drawer, Empty, Field, PageHead, PhotoField, Search, Select, Skeleton, Steps, useToast, VideoField } from "../ui";

type Metal = Purity["metal"];
type Item = { metal: Metal; purity: string; remark: string; weight_g: string; amount: string };
type Method = "tunai" | "bank" | "campur";

const METAL_LABEL: Record<Metal, string> = { emas: "Emas", perak: "Perak" };
const METHODS: { value: Method; label: string }[] = [
  { value: "tunai", label: "Tunai" },
  { value: "bank", label: "Bank transfer" },
  { value: "campur", label: "Tunai + bank" },
];

const OTHER = "Lain-lain";
type Proof = "item" | "ic" | "video" | "slip";
const newToken = () => crypto.randomUUID().replaceAll("-", "");
const newItem = (): Item => ({ metal: "emas", purity: "", remark: "", weight_g: "", amount: "" });
const EMPTY = {
  kind: "beli" as "beli" | "pajak",
  branch_id: "",
  phone: "",
  name: "",
  ic_no: "",
  address: "",
  items: [newItem()],
  institution: "",
  redeem: "",
  payout: "",
  method: "tunai" as Method,
  cash: "",
  bank_name: "",
  bank_account: "",
  bank_holder: "",
  note: "",
  item_key: "",
  ic_key: "",
  video_key: "",
  still_key: "",
  video_for: "",
  transfer_key: "",
};

const toSen = (value: string) => Math.round((Number(value) || 0) * 100);
const MAKERS = ["partner", "manager", "staff"];

export default function Receipts({ me, company, start = false }: { me: Me; company: number; start?: boolean }) {
  const [list, setList] = useState<ReceiptRow[] | null>(() => peek<ReceiptRow[]>(`/receipts?company=${company}&q=`) ?? null);
  const [purities, setPurities] = useState<Purity[]>([]);
  const [branches, setBranches] = useState<{ id: number; name: string; state: string }[]>([]);
  const draftKey = `receipt-draft:${me.user.id}:${company}`;
  const fresh = () => ({ ...EMPTY, token: newToken(), branch_id: String(me.user.branch_id ?? "") });
  const [draft] = useState(() => {
    const saved = sessionStorage.getItem(draftKey);
    return saved ? (JSON.parse(saved) as ReturnType<typeof fresh>) : null;
  });
  const [open, setOpen] = useState(start || !!draft);
  const [form, setForm] = useState(() => draft ?? fresh());
  const [agent, setAgent] = useState<string | null>(null);
  const [known, setKnown] = useState<{ name: string; ic: string } | null>(null);
  const [confirmIc, setConfirmIc] = useState(false);
  const [videoStale, setVideoStale] = useState(false);
  const [pick, setPick] = useState<Proof | "none" | null>(null);
  const [repeat, setRepeat] = useState<{ visits: number; last_visit: string | null } | null>(null);
  const [query, setQuery] = useState("");
  const [unsent, setUnsent] = useState(false);
  const [viewId, setViewId] = useState<number | null>(null);
  const toast = useToast();
  const set = (key: keyof typeof EMPTY) => (value: string) => setForm((f) => ({ ...f, [key]: value }));
  const canMake = MAKERS.includes(me.user.role);
  const canSend = me.user.role !== "agent";
  const agentOn = useFeature("agent");

  useEffect(() => {
    const blank = !form.phone && !form.name && !form.ic_no && !form.item_key && !form.ic_key && !form.video_key && form.items.every((it) => !it.purity && !it.weight_g && !it.amount);
    if (blank) sessionStorage.removeItem(draftKey);
    else sessionStorage.setItem(draftKey, JSON.stringify(form));
  }, [form]);

  const load = (term = "") => api<ReceiptRow[]>(`/receipts?company=${company}&q=${encodeURIComponent(term)}`).then(setList);

  useEffect(() => {
    if (canMake) {
      api<typeof branches>(`/receipts/branches?company=${company}`).then(setBranches);
      api<Settings>(`/settings?company=${company}`).then((s) => setPurities(s.purities));
    }
  }, [company]);

  useEffect(() => {
    const term = query.trim();
    let live = true;
    const timer = setTimeout(() => api<ReceiptRow[]>(`/receipts?company=${company}&q=${encodeURIComponent(term)}`).then((data) => live && setList(data)), term ? 350 : 0);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [query, company]);

  const phone = form.phone.replace(/\D/g, "");
  const [phones, setPhones] = useState<{ phone: string; name: string }[]>([]);
  useEffect(() => {
    if (phone.length < 3 || !canMake) return setPhones([]);
    let live = true;
    const timer = setTimeout(() => api<typeof phones>(`/receipts/phones?company=${company}&q=${phone}`).then((list) => live && setPhones(list)), 200);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [phone]);
  const suggest = phones.some((p) => p.phone === phone) ? [] : phones;
  const filled = useRef("");
  useEffect(() => {
    setAgent(null);
    setRepeat(null);
    setKnown(null);
    setConfirmIc(false);
    if (filled.current && filled.current !== phone) {
      filled.current = "";
      setForm((f) => ({ ...f, name: "", ic_no: "", address: "" }));
    }
    if (!/^01\d{8,9}$/.test(phone) || !canMake) return;
    let live = true;
    const timer = setTimeout(async () => {
      const found = await api<{ name: string; ic_no: string; address: string; agent_name: string | null; visits: number; last_visit: string | null } | null>(`/receipts/customer?company=${company}&phone=${phone}`);
      if (!found || !live) return;
      setAgent(found.agent_name);
      if (found.ic_no) setKnown({ name: found.name, ic: found.ic_no });
      setRepeat({ visits: found.visits, last_visit: found.last_visit });
      filled.current = phone;
      setForm((f) => ({ ...f, name: found.name || f.name, ic_no: found.ic_no || f.ic_no, address: found.address || f.address }));
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [phone]);

  const setItem = (index: number, patch: Partial<Item>) => setForm((f) => ({ ...f, items: f.items.map((it, i) => (i === index ? { ...it, ...patch } : it)) }));
  const pajak = form.kind === "pajak";
  const redeem = pajak ? toSen(form.redeem) : 0;
  const paid = pajak ? toSen(form.payout) : form.items.reduce((sum, it) => sum + toSen(it.amount), 0);
  const value = paid + redeem;
  const cash = form.method === "tunai" ? paid : form.method === "bank" ? 0 : toSen(form.cash);
  const transfer = paid - cash;

  const icDigits = form.ic_no.replace(/\D/g, "");
  const icClash = !!known && icDigits.length === 12 && known.ic.replace(/\D/g, "") !== icDigits;
  const [moved, setMoved] = useState<{ name: string; phone: string; recruiter: string | null } | null>(null);
  useEffect(() => {
    setMoved(null);
    if (icDigits.length !== 12 || !canMake || !agentOn) return;
    let live = true;
    api<typeof moved>(`/receipts/agent-ic?company=${company}&ic=${icDigits}&phone=${phone}`).then((found) => live && setMoved(found));
    return () => {
      live = false;
    };
  }, [icDigits, phone]);
  const customerReady = /^01\d{8,9}$/.test(phone) && !!form.name.trim() && icDigits.length === 12 && !!form.branch_id && (!icClash || confirmIc);
  const itemsReady =
    form.items.every((it) => !!it.purity && (it.purity !== OTHER || !!it.remark.trim()) && Number(it.weight_g) > 0 && (pajak || Number(it.amount) > 0)) &&
    (!pajak || (!!form.institution.trim() && redeem > 0)) &&
    paid > 0 &&
    cash >= 0 &&
    transfer >= 0 &&
    (transfer === 0 || (!!form.bank_name.trim() && !!form.bank_account.trim() && !!form.bank_holder.trim()));
  const script = `Saya, ${form.name || "(nama)"}, No. IC ${form.ic_no || "(IC)"}, mengaku barang ini milik saya yang sah dan bukan barang curi. Saya bersetuju menjual barang ini dengan harga ${rmSen(value)}${redeem ? `, termasuk tebus surat pajak ${rmSen(redeem)}` : ""}.`;

  const proofReady = !!form.item_key && !!form.ic_key && !!form.video_key && form.video_for === script && !!form.still_key && (transfer === 0 || !!form.transfer_key);

  const missing = (
    [
      ["item", !form.item_key],
      ["ic", !form.ic_key],
      ["video", !form.video_key],
      ["slip", transfer > 0 && !form.transfer_key],
    ] as [Proof, boolean][]
  ).find(([, empty]) => empty)?.[0];
  const liveProof = pick === "none" ? null : (pick ?? missing ?? null);
  const cam = (proof: Proof) => ({ live: liveProof === proof, onLive: (on: boolean) => setPick(on ? proof : "none") });
  const proofSet = (key: "item_key" | "ic_key" | "transfer_key") => (value: string) => {
    set(key)(value);
    setPick(null);
  };

  useEffect(() => {
    if (!form.video_key || form.video_for === script) return;
    setForm((f) => ({ ...f, video_key: "", still_key: "", video_for: "" }));
    setVideoStale(true);
  }, [script]);

  async function save() {
    const { phone: _, name, ic_no, address, items, transfer_key, video_for: __, ...rest } = form;
    const made = await api<{ id: number; new_agent: boolean }>("/receipts", {
      body: { ...rest, customer: { phone, name, ic_no, address, confirm_ic: icClash && confirmIc }, items, paid: form.payout, cash: cash / 100, transfer_key: transfer > 0 ? transfer_key : "" },
    });
    toast(made.new_agent ? "Resit disimpan dan customer kini didaftar sebagai agent. Hantar ke WhatsApp sekarang." : "Resit berjaya disimpan. Hantar ke WhatsApp sekarang.");
    setOpen(false);
    setViewId(made.id);
    setForm(fresh());
    setVideoStale(false);
    setPick(null);
    load(query.trim());
  }

  const pending = (r: ReceiptRow) => !r.void_at && (!r.sent_customer_at || (agentOn && !!r.agent && !r.sent_agent_at));
  const waiting = (list ?? []).filter(pending).length;
  const rows = (list ?? []).filter((r) => !unsent || pending(r));

  return (
    <section>
      <PageHead
        title="Resit"
        subtitle={list ? `${count(list.length)} resit terkini` : "Memuatkan…"}
        action={
          canMake && (
            <button className="btn primary" onClick={() => setOpen(true)}>
              <Icon name="plus" size={18} /> Resit baru
            </button>
          )
        }
      />

      <div className="toolbar">
        <Search value={query} onChange={setQuery} placeholder="Cari no. resit, nama atau telefon" />
        {canSend && (
          <div className="chips" role="group" aria-label="Tapis status hantar">
            <button className={!unsent ? "chip on" : "chip"} onClick={() => setUnsent(false)}>
              Semua
            </button>
            <button className={unsent ? "chip on" : "chip"} onClick={() => setUnsent(true)}>
              Belum hantar ({count(waiting)})
            </button>
          </div>
        )}
      </div>

      {!list ? (
        <Skeleton />
      ) : !rows.length ? (
        <div className="card">
          <Empty icon="receipt" title={list.length ? "Tiada padanan" : "Belum ada resit"} text={canMake && !list.length ? "Tekan Resit baru untuk mula." : undefined} />
        </div>
      ) : (
        <div className="card flush">
          <table className="table num">
            <thead>
              <tr>
                <th>No. resit</th>
                <th>Customer</th>
                <th className="hide-sm">Cawangan</th>
                {agentOn && <th className="hide-sm">Agent</th>}
                <th className="r hide-sm">Berat</th>
                <th className="r hide-sm">Dibayar</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} onClick={() => setViewId(r.id)}>
                  <td>
                    <b className="mono nowrap">{r.number}</b>
                    {r.void_at && <span className="pill bad">BATAL</span>}
                    <small className="sub">
                      {r.created_at.slice(0, 16)} · {r.kind === "pajak" ? "Tebus pajak" : "Belian"}
                    </small>
                  </td>
                  <td>
                    <b className="wrap-text">{r.customer}</b>
                    <small className="sub nowrap">
                      <span className="mono">{r.phone}</span>
                      {r.visits > 1 && (
                        <span className="repeat-mark" title={`Customer ulangan, ${r.visits} kali ${seenWhere(me.user.role)}`}>
                          {" "}
                          · {r.visits}×
                        </span>
                      )}
                    </small>
                    <small className="sub show-sm">
                      <b>{rmSen(r.paid_sen)}</b>
                      {canSend && pending(r) && <span className="warn-text"> · Belum hantar</span>}
                    </small>
                  </td>
                  <td className="hide-sm">
                    <span className="wrap-text">{r.branch}</span>
                    <small className="sub clip">{r.staff}</small>
                  </td>
                  {agentOn && <td className="hide-sm">{r.agent ?? "—"}</td>}
                  <td className="r hide-sm">{grams(r.gold_g + r.silver_g)}</td>
                  <td className="r hide-sm">
                    <b className="nowrap">{rmSen(r.paid_sen)}</b>
                    {canSend && pending(r) && <small className="sub warn-text">Belum hantar</small>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {viewId && (
        <ReceiptSheet
          id={viewId}
          canSend={canSend}
          role={me.user.role}
          onClose={() => setViewId(null)}
          onVoid={() => setList((l) => l && l.map((r) => (r.id === viewId ? { ...r, void_at: "now" } : r)))}
          onSent={(to) => setList((l) => l && l.map((r) => (r.id === viewId ? { ...r, [to === "customer" ? "sent_customer_at" : "sent_agent_at"]: "now" } : r)))}
        />
      )}

      {open && (
        <Drawer title="Resit baru" subtitle={form.kind === "pajak" ? "Tebus surat pajak" : "Belian emas & perak"} onClose={() => setOpen(false)}>
          <Steps
            submitLabel="Simpan resit"
            onSubmit={save}
            steps={[
              {
                title: "Customer",
                ready: customerReady,
                body: (
                  <>
                    <div className="seg full" role="group" aria-label="Jenis resit">
                      <button type="button" className={form.kind === "beli" ? "on" : ""} onClick={() => set("kind")("beli")}>
                        Belian
                      </button>
                      <button type="button" className={form.kind === "pajak" ? "on" : ""} onClick={() => set("kind")("pajak")}>
                        Tebus surat pajak
                      </button>
                    </div>
                    <Select
                      label="Cawangan bertugas"
                      value={form.branch_id}
                      onChange={set("branch_id")}
                      placeholder="Pilih cawangan"
                      options={branches.map((b) => ({ value: b.id, label: `${b.name} · ${b.state}${b.id === me.user.branch_id ? " (cawangan sendiri)" : ""}` }))}
                    />
                    {!!me.user.branch_id && form.branch_id !== String(me.user.branch_id) && form.branch_id && <p className="agent-tag">Anda sedang ganti di cawangan lain. Resit akan direkod di cawangan ini.</p>}
                    <Field label="No. telefon" value={form.phone} onChange={set("phone")} inputMode="tel" autoComplete="off" placeholder="0123456789" />
                    {suggest.length > 0 && (
                      <div className="phone-pick" role="list" aria-label="Customer sedia ada">
                        {suggest.map((p) => (
                          <button key={p.phone} type="button" role="listitem" onClick={() => set("phone")(p.phone)}>
                            <span className="mono">{p.phone}</span>
                            <b>{p.name || "Tiada nama"}</b>
                          </button>
                        ))}
                      </div>
                    )}
                    {repeat && (
                      <p className={repeat.visits ? "agent-tag repeat" : "agent-tag"}>
                        <Icon name="receipt" size={16} />
                        {repeat.visits ? (
                          <span>
                            Customer ulangan: pernah datang <b>{repeat.visits} kali</b> {seenWhere(me.user.role)}, terakhir {repeat.last_visit && dateOf(repeat.last_visit)}
                          </span>
                        ) : (
                          <span>Kali pertama {seenWhere(me.user.role)}</span>
                        )}
                      </p>
                    )}
                    {agent && (
                      <p className="agent-tag">
                        <Icon name="user" size={16} /> Customer agent <b>{agent}</b>
                      </p>
                    )}
                    <Field caps="title" label="Nama penuh" value={form.name} onChange={set("name")} />
                    <Field label="No. IC" value={form.ic_no} onChange={set("ic_no")} inputMode="numeric" placeholder="900101-14-5678" />
                    {moved && (
                      <div className="alert">
                        <p>
                          No. IC ini milik agent <b>{moved.name}</b> (no. dalam sistem <span className="mono">{moved.phone}</span>). Mungkin dia sudah tukar nombor.
                        </p>
                        <p>
                          Resit ini dikira jualan agent sendiri{moved.recruiter ? <>, komisen kepada <b>{moved.recruiter}</b></> : ", tiada komisen"}. Permohonan tukar no. telefon akan dihantar kepada pegawai atasan.
                        </p>
                      </div>
                    )}
                    {icClash && (
                      <div className="alert">
                        <p>
                          No. telefon ini sudah didaftar atas nama <b>{known.name}</b> dengan No. IC <span className="mono">{known.ic}</span>. Semak semula nombor telefon.
                        </p>
                        <label className="check">
                          <input type="checkbox" checked={confirmIc} onChange={(e) => setConfirmIc(e.target.checked)} />
                          Saya sahkan nombor ini kini milik customer ini (nama dan IC lama akan diganti)
                        </label>
                      </div>
                    )}
                    <Field caps="title" label="Alamat" value={form.address} onChange={set("address")} />
                  </>
                ),
              },
              {
                title: "Barang & bayaran",
                ready: itemsReady,
                body: (
                  <>
                    {form.items.map((it, i) => (
                      <fieldset key={i} className="item">
                        <legend>
                          Barang {i + 1}
                          {form.items.length > 1 && (
                            <button type="button" className="link danger" onClick={() => setForm((f) => ({ ...f, items: f.items.filter((_, j) => j !== i) }))}>
                              Buang
                            </button>
                          )}
                        </legend>
                        <div className="grid-2">
                          <Select
                            label="Logam"
                            value={it.metal}
                            placeholder="Pilih"
                            onChange={(v) => v && setItem(i, { metal: v as Metal, purity: "" })}
                            options={(Object.keys(METAL_LABEL) as Metal[]).map((m) => ({ value: m, label: METAL_LABEL[m] }))}
                          />
                          <Select
                            label="Mutu"
                            value={it.purity}
                            onChange={(v) => setItem(i, { purity: v, remark: "" })}
                            placeholder="Pilih mutu"
                            options={[...purities.filter((p) => p.metal === it.metal).map((p) => ({ value: p.name, label: p.name })), { value: OTHER, label: OTHER }]}
                          />
                          {it.purity === OTHER && (
                            <Field caps="title" label="Nyatakan mutu" value={it.remark} onChange={(v) => setItem(i, { remark: v })} placeholder="Contoh: emas putih 18K" />
                          )}
                          <Field label="Berat (g)" value={it.weight_g} onChange={(v) => setItem(i, { weight_g: v })} inputMode="decimal" placeholder="0.00" />
                          {!pajak && <Field label="Jumlah harga (RM)" value={it.amount} onChange={(v) => setItem(i, { amount: v })} inputMode="decimal" placeholder="0.00" />}
                        </div>
                      </fieldset>
                    ))}
                    {form.items.length < 8 && (
                      <button type="button" className="btn ghost wide" onClick={() => setForm((f) => ({ ...f, items: [...f.items, newItem()] }))}>
                        <Icon name="plus" size={18} /> Tambah barang
                      </button>
                    )}

                    {form.kind === "pajak" && (
                      <div className="grid-2">
                        <Field caps="title" label="Institusi pajak" value={form.institution} onChange={set("institution")} />
                        <Field label="Nilai tebus (RM)" value={form.redeem} onChange={set("redeem")} inputMode="decimal" hint="Dibayar kepada kedai pajak" />
                        <Field label="Bayaran kepada customer (RM)" value={form.payout} onChange={set("payout")} inputMode="decimal" />
                      </div>
                    )}

                    <span className="label">Kaedah bayaran</span>
                    <div className="seg full" role="group" aria-label="Kaedah bayaran">
                      {METHODS.map((m) => (
                        <button key={m.value} type="button" className={form.method === m.value ? "on" : ""} onClick={() => set("method")(m.value)}>
                          {m.label}
                        </button>
                      ))}
                    </div>
                    {form.method === "campur" && <Field label="Bayaran tunai (RM)" value={form.cash} onChange={set("cash")} inputMode="decimal" hint={`Baki ${rmSen(Math.max(transfer, 0))} melalui bank`} />}
                    {transfer > 0 && (
                      <div className="grid-2">
                        <Field caps="title" label="Nama bank" value={form.bank_name} onChange={set("bank_name")} placeholder="Maybank" />
                        <Field label="No. akaun" value={form.bank_account} onChange={set("bank_account")} inputMode="numeric" />
                        <Field caps="title" label="Nama pemegang akaun" value={form.bank_holder} onChange={set("bank_holder")} />
                      </div>
                    )}

                    <dl className="sum">
                      {pajak && (
                        <>
                          <dt>Nilai tebus</dt>
                          <dd>{rmSen(redeem)}</dd>
                          <dt>Jumlah keseluruhan</dt>
                          <dd>{rmSen(value)}</dd>
                        </>
                      )}
                      {form.method === "campur" && (
                        <>
                          <dt>Tunai</dt>
                          <dd>{rmSen(cash)}</dd>
                          <dt>Bank transfer</dt>
                          <dd>{rmSen(transfer)}</dd>
                        </>
                      )}
                      <dt className="total">Dibayar kepada customer</dt>
                      <dd className="total">{rmSen(paid)}</dd>
                    </dl>
                  </>
                ),
              },
              {
                title: "Bukti",
                ready: proofReady,
                body: (
                  <>
                    <div className="photos">
                      <PhotoField label="Gambar barang" value={form.item_key} onChange={proofSet("item_key")} company={company} shot="item" {...cam("item")} />
                      <PhotoField label="Gambar IC customer" value={form.ic_key} onChange={proofSet("ic_key")} company={company} shot="ic" {...cam("ic")} />
                    </div>
                    <VideoField
                      label="Video akuan (kamera depan)"
                      value={{ video: form.video_key, still: form.still_key }}
                      onChange={(k) => {
                        setVideoStale(false);
                        setPick(null);
                        setForm((f) => ({ ...f, video_key: k.video, still_key: k.still, video_for: script }));
                      }}
                      company={company}
                      script={script}
                      {...cam("video")}
                    />
                    {videoStale && <p className="alert">Maklumat customer atau jumlah wang berubah selepas video dirakam. Sila rakam video akuan semula.</p>}
                    {transfer > 0 && (
                      <PhotoField
                        label={`Bukti bank transfer ${rmSen(transfer)} (simpanan sahaja, tidak dalam resit)`}
                        value={form.transfer_key}
                        onChange={proofSet("transfer_key")}
                        company={company}
                        shot="slip"
                        {...cam("slip")}
                      />
                    )}
                    <Field label="Catatan / lokasi (pilihan)" value={form.note} onChange={set("note")} />
                  </>
                ),
              },
            ]}
          />
        </Drawer>
      )}
    </section>
  );
}

const seenWhere = (role: Role) => (role === "partner" ? "di negeri anda" : role === "manager" || role === "staff" ? "di cawangan anda" : "di semua cawangan");

function CustomerHistory({ history, role }: { history?: Visit[]; role: Role }) {
  if (!history?.length) return null;
  const total = history.reduce((n, h) => n + h.count, 0);
  const wide = isGlobal(role) || role === "hq";
  const states = new Set(history.map((h) => h.state)).size;
  return (
    <details className="play history no-print" open={total > 1}>
      <summary>
        <Icon name="user" size={18} />
        {total > 1 ? `Customer ulangan · ${total} resit ${seenWhere(role)}` : `Kali pertama ${seenWhere(role)}`}
      </summary>
      {total > 1 && (
        <div className="history-body">
          {wide && (
            <p className="muted">
              Datang di {history.length} cawangan{states > 1 ? `, ${states} negeri` : ""}.
            </p>
          )}
          <ul>
            {history.map((h) => (
              <li key={`${h.branch}-${h.state}`}>
                <span>
                  <b>{h.branch}</b>
                  <small>{h.state}</small>
                </span>
                <span className="r">
                  <b>{h.count}×</b>
                  <small>terakhir {dateOf(h.last_visit)}</small>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </details>
  );
}

const VOID_DAYS = 7;

const canVoid = (role: Role, r: ReceiptDetail) =>
  !r.void_at && (isGlobal(role) || role === "hq" || ((role === "manager" || role === "partner") && Date.now() - Date.parse(`${r.created_at.replace(" ", "T")}+08:00`) < VOID_DAYS * 864e5));

function VoidForm({ id, onDone }: { id: number; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!confirm("Batalkan resit ini? Komisen agent akan ditolak. Tindakan ini tidak boleh diundur.")) return;
    setBusy(true);
    setError("");
    try {
      await api(`/receipts/${id}/void`, { body: { reason } });
      onDone();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="play no-print">
      <summary>
        <Icon name="close" size={18} /> Batal resit
      </summary>
      <form className="void-form" onSubmit={submit}>
        <p className="muted">Resit tidak dipadam. Ia ditanda BATAL, dan komisen agent ditolak daripada bakinya.</p>
        <Field label="Sebab batal" value={reason} onChange={setReason} placeholder="Contoh: salah isi berat" />
        {error && <p className="alert">{error}</p>}
        <button className="btn danger" disabled={busy || reason.trim().length < 3}>
          {busy ? "Sila tunggu…" : "Batalkan resit"}
        </button>
      </form>
    </details>
  );
}

function ReceiptSheet({ id, canSend, role, onClose, onSent, onVoid }: { id: number; canSend: boolean; role: Role; onClose: () => void; onSent: (to: "customer" | "agent") => void; onVoid: () => void }) {
  const agentOn = useFeature("agent");
  const toast = useToast();
  const [r, setR] = useState<ReceiptDetail | null>(null);

  useEffect(() => {
    api<ReceiptDetail>(`/receipts/${id}`).then(setR);
  }, [id]);

  async function voided() {
    setR(await api<ReceiptDetail>(`/receipts/${id}`));
    onVoid();
    toast("Resit dibatalkan");
  }

  async function sent(to: "customer" | "agent") {
    await api(`/receipts/${id}/sent`, { body: { to } });
    setR((x) => x && { ...x, [to === "customer" ? "sent_customer_at" : "sent_agent_at"]: "now" });
    onSent(to);
  }

  return (
    <Drawer title={r?.number ?? "Resit"} subtitle={r ? r.customer : "Memuatkan…"} onClose={onClose}>
      {!r ? (
        <Skeleton />
      ) : (
        <>
          {r.void_at && (
            <p className="alert no-print">
              Resit ini telah dibatalkan{r.void_by ? ` oleh ${r.void_by}` : ""}. Sebab: {r.void_reason}
            </p>
          )}
          <div className="send no-print">
            {canSend && !r.void_at && (
              <a className="btn wa" href={waLink(r, "customer")} target="_blank" rel="noopener" onClick={() => sent("customer")}>
                <Icon name="send" size={18} /> {r.sent_customer_at ? "Hantar semula ke customer" : "Hantar ke customer"}
              </a>
            )}
            {canSend && !r.void_at && agentOn && r.agent_phone && (
              <a className="btn wa" href={waLink(r, "agent")} target="_blank" rel="noopener" onClick={() => sent("agent")}>
                <Icon name="send" size={18} /> {r.sent_agent_at ? "Hantar semula ke agent" : `Hantar ke agent (${r.agent})`}
              </a>
            )}
            <button className="btn ghost" onClick={() => print()}>
              <Icon name="print" size={18} /> Cetak / PDF
            </button>
          </div>
          {canSend && !r.void_at && (
            <p className="send-state no-print">
              <span className={r.sent_customer_at ? "pill ok" : "pill warn"}>Customer: {r.sent_customer_at ? "sudah hantar" : "belum hantar"}</span>
              {agentOn && r.agent_phone && <span className={r.sent_agent_at ? "pill ok" : "pill warn"}>Agent: {r.sent_agent_at ? "sudah hantar" : "belum hantar"}</span>}
            </p>
          )}
          {r.video_key && (
            <details className="play no-print">
              <summary>
                <Icon name="video" size={18} /> Main video akuan
              </summary>
              <video src={fileUrl(r.video_key)} controls playsInline preload="none" />
            </details>
          )}
          {canSend && r.transfer_key && (
            <details className="play no-print">
              <summary>
                <Icon name="receipt" size={18} /> Bukti bank transfer {rmSen(r.transfer_sen)}
              </summary>
              <img src={fileUrl(r.transfer_key)} alt="Bukti bank transfer" />
            </details>
          )}
          <CustomerHistory history={r.history} role={role} />
          {canVoid(role, r) && <VoidForm id={r.id} onDone={voided} />}
          <ReceiptView r={r} media={(kind) => fileUrl(kind === "logo" ? r.logo_key : r[`${kind}_key`])} />
        </>
      )}
    </Drawer>
  );
}
