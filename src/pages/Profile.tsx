/*! © Trulab Production. Developed by Trulab Studio Division. */
import { type FormEvent, useState } from "react";
import { ROLE_LABEL } from "../../shared/roles";
import { api, type Me } from "../api";
import { Icon } from "../icons";
import { Avatar, Field, PageHead, useToast } from "../ui";

export default function Profile({ me, onLogout }: { me: Me; onLogout: () => void }) {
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
        <Avatar name={me.user.name} size={64} />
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
      <form className="card" onSubmit={submit}>
        <h2>Tukar kata laluan</h2>
        <Field label="Kata laluan semasa" value={current} onChange={setCurrent} type="password" autoComplete="current-password" />
        <Field label="Kata laluan baru" value={next} onChange={setNext} type="password" autoComplete="new-password" hint="Sekurang-kurangnya 8 aksara" />
        {error && <p className="alert">{error}</p>}
        <button className="btn primary" disabled={!current || next.length < 8}>
          <Icon name="key" size={18} /> Simpan kata laluan
        </button>
      </form>
      <button className="btn ghost wide mobile-only" onClick={onLogout}>
        <Icon name="logout" size={18} /> Log keluar
      </button>
    </section>
  );
}
