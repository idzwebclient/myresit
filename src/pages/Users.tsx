/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useEffect, useState } from "react";
import { CREATES, NEEDS_BRANCH, NEEDS_STATE, ROLE_LABEL, type Role, STATES } from "../../shared/roles";
import { api, type Branch, fileUrl, type Me, type Person } from "../api";
import { Field, PhotoField, Select, Sheet, Steps } from "../ui";

const EMPTY = { name: "", ic_no: "", phone: "", photo_key: "", ic_key: "", role: "", state: "", branch_id: "", recruited_by: "", password: "" };

export default function Users({ me, company }: { me: Me; company: number }) {
  const [list, setList] = useState<Person[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<Person | null>(null);
  const [form, setForm] = useState(EMPTY);
  const set = (key: keyof typeof form) => (value: string) => setForm({ ...form, [key]: value });

  const actor = me.user.role;
  const roles = CREATES[actor];
  const role = form.role as Role;
  const pickState = NEEDS_STATE.includes(role) && !["partner", "agent"].includes(actor);
  const pickBranch = NEEDS_BRANCH.includes(role) && actor !== "manager";
  const pickRecruiter = role === "agent" && actor !== "agent";
  const recruiters = list.filter((p) => p.role === "agent" && p.state === form.state);

  const load = () => api<Person[]>(`/users?company=${company}`).then(setList);

  useEffect(() => {
    load();
    api<Branch[]>(`/branches?company=${company}`).then(setBranches);
  }, [company]);

  async function save() {
    await api("/users", { body: { ...form, company_id: company } });
    setOpen(false);
    setForm(EMPTY);
    load();
  }

  const placeReady = !!role && (!pickState || !!form.state) && (!pickBranch || !!form.branch_id) && form.password.length >= 8;

  return (
    <section>
      <div className="head">
        <h1>Pengguna</h1>
        {roles.length > 0 && <button onClick={() => setOpen(true)}>+ Daftar</button>}
      </div>
      <ul className="list">
        {list.map((p) => (
          <li key={p.id}>
            <button type="button" className="item" onClick={() => setView(p)}>
              {p.photo_key ? <img src={fileUrl(p.photo_key)} alt="" className="avatar" /> : <span className="avatar" />}
              <span>
                <b>{p.name}</b>
                <small>
                  {ROLE_LABEL[p.role]} · {p.branch_name ?? p.state ?? "-"} · {p.phone}
                </small>
              </span>
            </button>
          </li>
        ))}
        {!list.length && <li className="muted">Belum ada pengguna.</li>}
      </ul>

      {view && (
        <Sheet title={view.name} onClose={() => setView(null)}>
          <dl className="facts">
            <dt>Peranan</dt>
            <dd>{ROLE_LABEL[view.role]}</dd>
            <dt>No. IC</dt>
            <dd>{view.ic_no}</dd>
            <dt>Telefon</dt>
            <dd>{view.phone}</dd>
            <dt>Tempat</dt>
            <dd>{view.branch_name ?? view.state ?? "-"}</dd>
            {view.recruiter_name && (
              <>
                <dt>Direkrut oleh</dt>
                <dd>{view.recruiter_name}</dd>
              </>
            )}
          </dl>
          <div className="pair">
            {view.photo_key && <img src={fileUrl(view.photo_key)} alt="Gambar diri" />}
            {view.ic_key && <img src={fileUrl(view.ic_key)} alt="Gambar IC" />}
          </div>
        </Sheet>
      )}

      {open && (
        <Sheet title="Daftar pengguna" onClose={() => setOpen(false)}>
          <Steps
            submitLabel="Simpan pengguna"
            onSubmit={save}
            steps={[
              {
                title: "Maklumat",
                ready: !!form.name && form.ic_no.replace(/\D/g, "").length === 12 && form.phone.length >= 10,
                body: (
                  <>
                    <Field label="Nama penuh (ikut IC)" value={form.name} onChange={set("name")} />
                    <Field label="No. IC" value={form.ic_no} onChange={set("ic_no")} inputMode="numeric" placeholder="900101021234" />
                    <Field label="No. telefon" value={form.phone} onChange={set("phone")} inputMode="tel" placeholder="0123456789" />
                  </>
                ),
              },
              {
                title: "Gambar",
                ready: !!form.photo_key && !!form.ic_key,
                body: (
                  <div className="pair">
                    <PhotoField label="Gambar diri" value={form.photo_key} onChange={set("photo_key")} company={company} />
                    <PhotoField label="Gambar IC" value={form.ic_key} onChange={set("ic_key")} company={company} />
                  </div>
                ),
              },
              {
                title: "Peranan",
                ready: placeReady,
                body: (
                  <>
                    <Select label="Peranan" value={form.role} onChange={(v) => setForm({ ...form, role: v, state: "", branch_id: "", recruited_by: "" })} options={roles.map((r) => ({ value: r, label: ROLE_LABEL[r] }))} />
                    {pickState && <Select label="Negeri" value={form.state} onChange={(v) => setForm({ ...form, state: v, recruited_by: "" })} options={STATES.map((s) => ({ value: s, label: s }))} />}
                    {pickBranch && <Select label="Cawangan" value={form.branch_id} onChange={set("branch_id")} options={branches.map((b) => ({ value: b.id, label: `${b.code} · ${b.name}` }))} />}
                    {pickRecruiter && form.state && <Select label="Direkrut oleh agent (pilihan)" value={form.recruited_by} onChange={set("recruited_by")} options={recruiters.map((p) => ({ value: p.id, label: p.name }))} />}
                    <Field label="Kata laluan awal (min 8)" value={form.password} onChange={set("password")} type="text" autoComplete="off" />
                  </>
                ),
              },
            ]}
          />
        </Sheet>
      )}
    </section>
  );
}
