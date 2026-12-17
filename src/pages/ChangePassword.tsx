/*! © Trulab Production. Developed by Trulab Studio Division. */
import { type FormEvent, useState } from "react";
import { api, type Me } from "../api";
import { Icon } from "../icons";
import { Field } from "../ui";

export default function ChangePassword({ me, onDone, onLogout }: { me: Me; onDone: () => void; onLogout: () => void }) {
  const [form, setForm] = useState({ current: "", next: "", again: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));
  const mismatch = form.again.length > 0 && form.again !== form.next;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (form.next !== form.again) return setError("Kata laluan baru tidak sama");
    setBusy(true);
    setError("");
    try {
      await api("/password", { body: { current: form.current, next: form.next } });
      onDone();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <form className="auth-form" onSubmit={submit}>
        <span className="mark"><Icon name="key" size={20} /></span>
        <h1>Tukar kata laluan</h1>
        <p className="muted">Hai {me.user.name}. Untuk keselamatan akaun, sila tukar kata laluan sebelum meneruskan.</p>
        <input type="text" value={me.user.phone} autoComplete="username" readOnly hidden />
        <Field label="Kata laluan semasa" value={form.current} onChange={set("current")} type="password" autoComplete="current-password" />
        <Field label="Kata laluan baru" value={form.next} onChange={set("next")} type="password" autoComplete="new-password" hint="Sekurang-kurangnya 8 aksara" />
        <Field label="Ulang kata laluan baru" value={form.again} onChange={set("again")} type="password" autoComplete="new-password" hint={mismatch ? "Belum sama dengan kata laluan baru" : undefined} />
        {error && <p className="alert">{error}</p>}
        <button className="btn primary wide" disabled={busy || !form.current || form.next.length < 8 || form.next !== form.again}>
          {busy ? "Sila tunggu…" : "Simpan dan teruskan"}
        </button>
        <button type="button" className="btn logout wide" onClick={onLogout}>
          <Icon name="logout" size={18} /> Log keluar
        </button>
      </form>
    </main>
  );
}
