/*! © Trulab Production. Developed by Trulab Studio Division. */
import { type FormEvent, useEffect, useState } from "react";
import { ROLE_LABEL } from "../../shared/roles";
import { api, type Me } from "../api";
import { Icon } from "../icons";
import { Avatar, Field, PageHead, PhotoField, useToast } from "../ui";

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

export default function Profile({ me, onLogout, onChanged }: { me: Me; onLogout: () => void; onChanged: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [error, setError] = useState("");
  const toast = useToast();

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
      <div className="card profile">
        <Avatar name={me.user.name} src={me.user.photo_key} size={64} />
        <div>
          <h3>{me.user.name}</h3>
          <span className={`pill role-${me.user.role}`}>{ROLE_LABEL[me.user.role]}</span>
        </div>
      </div>
      <div className="card">
        <dl className="facts">
          <dt>Kod</dt>
          <dd>
            <span className="code">{me.user.code ?? "—"}</span>
          </dd>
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
      <div className="card">
        <h2>Gambar profil</h2>
        <PhotoField
          label="Gambar muka"
          value={me.user.photo_key ?? ""}
          shot="face"
          self
          onChange={async (key) => {
            try {
              await api("/photo", { method: "PUT", body: { photo_key: key } });
              toast("Gambar profil dikemas kini");
              onChanged();
            } catch (e) {
              toast((e as Error).message);
            }
          }}
        />
      </div>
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
