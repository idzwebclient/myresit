/*! © Trulab Production. Developed by Trulab Studio Division. */
import { type FormEvent, useState } from "react";
import { ROLE_LABEL } from "../../shared/roles";
import { api, type Me } from "../api";
import { Field } from "../ui";

export default function Profile({ me }: { me: Me }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [note, setNote] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      await api("/password", { body: { current, next } });
      setCurrent("");
      setNext("");
      setNote("Kata laluan berjaya ditukar.");
    } catch (err) {
      setNote((err as Error).message);
    }
  }

  return (
    <section>
      <h1>Profil</h1>
      <dl className="facts card">
        <dt>Nama</dt>
        <dd>{me.user.name}</dd>
        <dt>Peranan</dt>
        <dd>{ROLE_LABEL[me.user.role]}</dd>
        <dt>Telefon</dt>
        <dd>{me.user.phone}</dd>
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
      <form className="card" onSubmit={submit}>
        <h2>Tukar kata laluan</h2>
        <Field label="Kata laluan semasa" value={current} onChange={setCurrent} type="password" autoComplete="current-password" />
        <Field label="Kata laluan baru (min 8)" value={next} onChange={setNext} type="password" autoComplete="new-password" />
        {note && <p className="muted">{note}</p>}
        <button disabled={!current || next.length < 8}>Simpan</button>
      </form>
    </section>
  );
}
