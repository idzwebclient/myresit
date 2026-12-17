/*! © Trulab Production. Developed by Trulab Studio Division. */
import { type FormEvent, useState } from "react";
import { api } from "../api";
import { Icon } from "../icons";
import { Field } from "../ui";

export default function Login({ setup, onDone }: { setup: boolean; onDone: () => void }) {
  const [form, setForm] = useState({ key: "", name: "", ic_no: "", phone: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api(setup ? "/setup" : "/login", { body: setup ? form : { phone: form.phone, password: form.password } });
      onDone();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <div className="auth-art" aria-hidden="true">
        <div className="auth-art-inner">
          <span className="mark big"><Icon name="gem" size={30} /></span>
          <h2>Resit emas digital, dari kaunter ke WhatsApp.</h2>
          <ul>
            <li>
              <Icon name="shield" size={18} /> Bukti IC, gambar dan video tersimpan selamat
            </li>
            <li>
              <Icon name="store" size={18} /> Semua cawangan dan negeri dalam satu sistem
            </li>
            <li>
              <Icon name="users" size={18} /> Agent dan komisen dijejak automatik
            </li>
          </ul>
        </div>
      </div>
      <form className="auth-form" onSubmit={submit}>
        <span className="mark"><Icon name="gem" size={20} /></span>
        <h1>{setup ? "Sediakan myresit" : "Log masuk"}</h1>
        <p className="muted">{setup ? "Daftar akaun Owner pertama untuk mula." : "Masukkan no. telefon dan kata laluan anda."}</p>
        {setup && (
          <>
            <Field label="Kunci setup" value={form.key} onChange={set("key")} type="password" />
            <Field caps="title" label="Nama penuh" value={form.name} onChange={set("name")} autoComplete="name" />
            <Field label="No. IC" value={form.ic_no} onChange={set("ic_no")} inputMode="numeric" />
          </>
        )}
        <Field label="No. telefon" value={form.phone} onChange={set("phone")} inputMode="tel" autoComplete="username" placeholder="0123456789" />
        <Field label="Kata laluan" value={form.password} onChange={set("password")} type="password" autoComplete={setup ? "new-password" : "current-password"} />
        {error && <p className="alert">{error}</p>}
        <button className="btn primary wide" disabled={busy}>
          {busy ? "Sila tunggu…" : setup ? "Daftar Owner" : "Log masuk"}
        </button>
        <small className="muted foot">© {new Date().getFullYear()} myresit · Trulab Production</small>
      </form>
    </main>
  );
}
