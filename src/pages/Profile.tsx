/*! © Trulab Production. Developed by Trulab Studio Division. */
import { type FormEvent, useEffect, useState } from "react";
import { type Heir, MAX_HEIRS, RELATIONS } from "../../shared/heirs";
import { ROLE_LABEL } from "../../shared/roles";
import { api, type Me, upload } from "../api";
import Camera from "../Camera";
import { shrink } from "../image";
import { Icon } from "../icons";
import { Avatar, Field, PageHead, Select, useToast } from "../ui";

type Change = { id: number; name: string; phone: string; reason: string; status: "pending" | "approved" | "rejected"; remark: string; created_at: string; decided_at: string | null; decided_name: string | null };

function ChangeDetails({ me, onChanged }: { me: Me; onChanged: () => void }) {
  const owner = me.user.role === "owner";
  const [mine, setMine] = useState<Change | null>(null);
  const [form, setForm] = useState({ name: me.user.name, phone: me.user.phone, reason: "" });
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const load = () => api<Change | null>("/changes/mine").then(setMine);

  useEffect(() => {
    if (!owner) load();
  }, []);

  const changed = form.name.trim() !== me.user.name || form.phone.replace(/\D/g, "") !== me.user.phone;

  async function run(task: () => Promise<unknown>, message: string) {
    setBusy(true);
    try {
      await task();
      toast(message);
      if (owner) onChanged();
      else await load();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(() => api("/changes", { body: form }), owner ? "Maklumat disimpan" : "Permohonan dihantar kepada pegawai atasan anda");
  };

  const pending = mine?.status === "pending";

  return (
    <form className="card" onSubmit={submit}>
      <h2>{owner ? "Ubah nama / no. telefon" : "Mohon tukar nama / no. telefon"}</h2>
      {!owner && <p className="muted">Pegawai atasan anda akan semak dan luluskan. No. telefon baru digunakan untuk log masuk selepas diluluskan.</p>}
      {pending && (
        <div className="callout">
          <Icon name="send" size={18} />
          <p>
            Menunggu kelulusan sejak {mine.created_at.slice(0, 16)}: <b>{mine.name}</b> · <span className="mono">{mine.phone}</span>
          </p>
        </div>
      )}
      {mine?.status === "rejected" && (
        <div className="callout bad">
          <Icon name="close" size={18} />
          <p>
            Permohonan terakhir tidak diluluskan oleh {mine.decided_name}: {mine.remark}
          </p>
        </div>
      )}
      {mine?.status === "approved" && (
        <div className="callout">
          <Icon name="check" size={18} />
          <p>Permohonan terakhir diluluskan oleh {mine.decided_name} pada {mine.decided_at?.slice(0, 16)}.</p>
        </div>
      )}
      {!pending && (
        <>
          <Field caps="title" label="Nama penuh" value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} />
          <Field label="No. telefon baru" value={form.phone} onChange={(v) => setForm((f) => ({ ...f, phone: v }))} inputMode="tel" />
          {!owner && <Field label="Sebab (pilihan)" value={form.reason} onChange={(v) => setForm((f) => ({ ...f, reason: v }))} placeholder="Contoh: tukar nombor baru" />}
          <button className="btn primary" disabled={!changed || busy}>
            <Icon name="check" size={18} /> {owner ? "Simpan" : "Hantar permohonan"}
          </button>
        </>
      )}
      {pending && (
        <button type="button" className="btn ghost" disabled={busy} onClick={() => run(() => api("/changes/mine", { method: "DELETE" }), "Permohonan dibatalkan")}>
          Batalkan permohonan
        </button>
      )}
    </form>
  );
}

const blank = (): Heir => ({ name: "", ic_no: "", relation: "" as Heir["relation"], phone: "" });

function Heirs() {
  const [saved, setSaved] = useState<Heir[] | null>(null);
  const [list, setList] = useState<Heir[]>([]);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  useEffect(() => {
    api<Heir[]>("/heirs").then((rows) => {
      setSaved(rows);
      setList(rows.length ? rows : [blank()]);
    });
  }, []);

  const edit = (i: number, patch: Partial<Heir>) => setList((l) => l.map((h, j) => (j === i ? { ...h, ...patch } : h)));
  const filled = list.filter((h) => h.name || h.ic_no || h.relation || h.phone);
  const ready = filled.every((h) => h.name.trim() && h.ic_no.replace(/\D/g, "").length === 12 && h.relation && /^01\d{8,9}$/.test(h.phone.replace(/\D/g, "")));
  const changed = JSON.stringify(filled) !== JSON.stringify(saved);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const rows = await api<Heir[]>("/heirs", { method: "PUT", body: { heirs: filled } });
      setSaved(rows);
      setList(rows.length ? rows : [blank()]);
      toast("Maklumat waris disimpan");
    } catch (err) {
      toast((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!saved) return null;
  return (
    <form className="card heirs" onSubmit={save}>
      <h2>Waris / penama</h2>
      <p className="muted">Orang yang dihubungi untuk baki komisen anda jika berlaku kematian. Maksimum {MAX_HEIRS} orang. Pembahagian tetap ikut undang-undang atau faraid.</p>
      {!saved.length && (
        <div className="callout bad">
          <Icon name="user" size={18} />
          <p>Anda belum isi maklumat waris.</p>
        </div>
      )}
      {list.map((h, i) => (
        <fieldset key={i} className="heir">
          <legend>
            Waris {i + 1}
            {list.length > 1 && (
              <button type="button" className="btn ghost sm" onClick={() => setList((l) => l.filter((_, j) => j !== i))}>
                <Icon name="close" size={16} /> Buang
              </button>
            )}
          </legend>
          <Field caps="title" label="Nama penuh" value={h.name} onChange={(v) => edit(i, { name: v })} />
          <Field label="No. IC" value={h.ic_no} onChange={(v) => edit(i, { ic_no: v })} inputMode="numeric" placeholder="900101-14-5678" />
          <Select label="Hubungan" value={h.relation} onChange={(v) => edit(i, { relation: v as Heir["relation"] })} options={RELATIONS.map((r) => ({ value: r, label: r }))} />
          <Field label="No. telefon" value={h.phone} onChange={(v) => edit(i, { phone: v })} inputMode="tel" placeholder="0123456789" />
        </fieldset>
      ))}
      {list.length < MAX_HEIRS && (
        <button type="button" className="btn ghost" onClick={() => setList((l) => [...l, blank()])}>
          <Icon name="plus" size={18} /> Tambah waris
        </button>
      )}
      <button className="btn primary" disabled={!changed || !ready || busy}>
        <Icon name="check" size={18} /> Simpan waris
      </button>
    </form>
  );
}

export default function Profile({ me, onLogout, onChanged }: { me: Me; onLogout: () => void; onChanged: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [error, setError] = useState("");
  const [shooting, setShooting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const toast = useToast();

  async function savePhoto(file: Blob) {
    setShooting(false);
    setUploading(true);
    try {
      const key = await upload(await shrink(file), null, "self");
      await api("/photo", { method: "PUT", body: { photo_key: key } });
      toast("Gambar profil dikemas kini");
      onChanged();
    } catch (err) {
      toast((err as Error).message);
    } finally {
      setUploading(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api("/password", { body: { current, next } });
      setCurrent("");
      setNext("");
      toast("Kata laluan berjaya ditukar");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <section>
      <PageHead title="Profil" />
      <div className="card">
        <div className="profile">
          <button type="button" className={uploading ? "me-photo busy" : "me-photo"} onClick={() => setShooting(true)} disabled={uploading || shooting} aria-label="Tukar gambar profil">
            <Avatar name={me.user.name} src={me.user.photo_key} size={84} />
            <span className="me-photo-badge">
              <Icon name="camera" size={16} />
            </span>
          </button>
          <div>
            <h3>{me.user.name}</h3>
            <span className={`pill role-${me.user.role}`}>{ROLE_LABEL[me.user.role]}</span>
            <button type="button" className="link-btn" onClick={() => setShooting(true)} disabled={uploading || shooting}>
              {uploading ? "Memuat naik…" : me.user.photo_key ? "Tukar gambar" : "Tambah gambar"}
            </button>
          </div>
        </div>
        {shooting && (
          <div className="me-camera">
            <Camera shot="face" onCapture={savePhoto} onCancel={() => setShooting(false)} />
          </div>
        )}
      </div>
      <div className="card">
        <dl className="facts">
          <dt>Kod</dt>
          <dd>
            <span className="code">{me.user.code ?? "—"}</span>
          </dd>
          <dt>No. IC</dt>
          <dd className="mono">{me.user.ic_no || "—"}</dd>
          <dt>Telefon</dt>
          <dd className="mono">{me.user.phone}</dd>
          {me.company && (
            <>
              <dt>Syarikat</dt>
              <dd>{me.company.name}</dd>
            </>
          )}
          {(me.branch || me.user.state) && (
            <>
              <dt>Tempat</dt>
              <dd>{me.branch?.name ?? me.user.state}</dd>
            </>
          )}
        </dl>
      </div>
      {me.user.role === "agent" && <Heirs />}
      <ChangeDetails me={me} onChanged={onChanged} />
      <form className="card" onSubmit={submit}>
        <h2>Tukar kata laluan</h2>
        <Field label="Kata laluan semasa" value={current} onChange={setCurrent} type="password" autoComplete="current-password" />
        <Field label="Kata laluan baru" value={next} onChange={setNext} type="password" autoComplete="new-password" hint="Sekurang-kurangnya 8 aksara" />
        {error && <p className="alert">{error}</p>}
        <button className="btn primary" disabled={!current || next.length < 8}>
          <Icon name="key" size={18} /> Simpan kata laluan
        </button>
      </form>
      <div className="mobile-only">
        <button type="button" className="btn logout wide" onClick={onLogout}>
          <Icon name="logout" size={18} /> Log keluar
        </button>
      </div>
    </section>
  );
}
