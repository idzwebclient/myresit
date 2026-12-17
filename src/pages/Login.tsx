/*! © Trulab Production. Developed by Trulab Studio Division. */
import { type FormEvent, useState } from "react";
import { api } from "../api";
import { Field } from "../ui";

export default function Login({ setup, onDone }: { setup: boolean; onDone: () => void }) {
  const [form, setForm] = useState({ key: "", name: "", ic_no: "", phone: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm({ ...form, [key]: value });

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
    <main className="login">
      <form className="card" onSubmit={submit}>
        <h1 className="brand">myrisit</h1>
        <p className="muted">{setup ? "Daftar akaun Owner pertama" : "Log masuk ke sistem resit"}</p>
        {setup && (
          <>
            <Field label="Kunci setup" value={form.key} onChange={set("key")} type="password" />
            <Field label="Nama penuh" value={form.name} onChange={set("name")} autoComplete="name" />
            <Field label="No. IC" value={form.ic_no} onChange={set("ic_no")} inputMode="numeric" />
          </>
        )}
        <Field label="No. telefon" value={form.phone} onChange={set("phone")} inputMode="tel" autoComplete="username" placeholder="0123456789" />
        <Field label="Kata laluan" value={form.password} onChange={set("password")} type="password" autoComplete={setup ? "new-password" : "current-password"} />
        {error && <p className="error">{error}</p>}
        <button disabled={busy}>{busy ? "Sila tunggu…" : setup ? "Daftar Owner" : "Log masuk"}</button>
      </form>
    </main>
  );
}
