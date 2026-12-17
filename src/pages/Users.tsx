/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useEffect, useState } from "react";
import { CREATES, NEEDS_BRANCH, NEEDS_STATE, ROLE_LABEL, type Role, STATES } from "../../shared/roles";
import { api, type Branch, fileUrl, type Me, type Person } from "../api";
import { Icon } from "../icons";
import { Avatar, Drawer, Empty, Field, PageHead, PhotoField, Search, Select, Skeleton, Steps, useToast } from "../ui";

const RESETS: Partial<Record<Role, Role[]>> = {
  owner: ["hq"],
  hq: ["partner", "manager", "staff", "agent"],
  partner: ["manager", "staff", "agent"],
};

const EMPTY = { name: "", ic_no: "", phone: "", photo_key: "", ic_key: "", role: "", state: "", branch_id: "", recruited_by: "", password: "" };

export default function Users({ me, company }: { me: Me; company: number }) {
  const [list, setList] = useState<Person[] | null>(null);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<Person | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [query, setQuery] = useState("");
  const [reset, setReset] = useState("");
  const [resetBusy, setResetBusy] = useState(false);
  const [filter, setFilter] = useState<Role | "">("");
  const toast = useToast();
  const set = (key: keyof typeof form) => (value: string) => setForm({ ...form, [key]: value });

  const actor = me.user.role;
  const isAgent = actor === "agent";
  const roles = CREATES[actor];
  const role = form.role as Role;
  const pickState = NEEDS_STATE.includes(role) && !["partner", "agent"].includes(actor);
  const pickBranch = NEEDS_BRANCH.includes(role) && actor !== "manager";
  const pickRecruiter = role === "agent" && actor !== "agent";
  const people = list ?? [];
  const recruiters = people.filter((p) => p.role === "agent" && p.state === form.state);
  const present = [...new Set(people.map((p) => p.role))];
  const q = query.trim().toLowerCase();
  const shown = people.filter((p) => (!filter || p.role === filter) && (!q || `${p.name} ${p.phone} ${p.ic_no}`.toLowerCase().includes(q)));

  async function resetPassword() {
    if (!view) return;
    setResetBusy(true);
    try {
      await api(`/users/${view.id}/password`, { method: "PATCH", body: { password: reset } });
      toast(`Kata laluan ${view.name} ditukar. Beritahu kata laluan baru kepadanya.`);
      setReset("");
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setResetBusy(false);
    }
  }

  const load = () => api<Person[]>(`/users?company=${company}`).then(setList);

  useEffect(() => {
    load();
    if (actor !== "agent") api<Branch[]>(`/branches?company=${company}`).then(setBranches);
  }, [company]);

  async function save() {
    await api("/users", { body: { ...form, company_id: company } });
    toast(`${form.name} berjaya didaftarkan`);
    setOpen(false);
    setForm(EMPTY);
    load();
  }

  const placeReady = !!role && (!pickState || !!form.state) && (!pickBranch || !!form.branch_id) && form.password.length >= 8;
  const place = (p: Person) => p.branch_name ?? p.state ?? "—";

  return (
    <section>
      <PageHead
        title={isAgent ? "Agent saya" : "Pengguna"}
        subtitle={list ? (isAgent ? `${people.length} agent yang anda rekrut` : `${people.length} orang dalam akses anda`) : "Memuatkan…"}
        action={
          roles.length > 0 && (
            <button className="btn primary" onClick={() => setOpen(true)}>
              <Icon name="plus" size={18} /> {isAgent ? "Daftar agent" : "Daftar"}
            </button>
          )
        }
      />

      {isAgent && (
        <div className="callout">
          <Icon name="users" size={18} />
          <p>
            Agent yang anda daftar di sini jadi <b>agent bawahan</b> anda. Anda dapat komisen setiap gram bagi customer mereka. Agent bawahan mereka pula bukan bawah anda (satu lapis sahaja).
          </p>
        </div>
      )}

      <div className="toolbar">
        <Search value={query} onChange={setQuery} placeholder="Cari nama, telefon atau IC" />
        {present.length > 1 && (
          <div className="chips" role="group" aria-label="Tapis peranan">
            <button className={!filter ? "chip on" : "chip"} onClick={() => setFilter("")}>
              Semua
            </button>
            {present.map((r) => (
              <button key={r} className={filter === r ? "chip on" : "chip"} onClick={() => setFilter(r)}>
                {ROLE_LABEL[r]}
              </button>
            ))}
          </div>
        )}
      </div>

      {!list ? (
        <Skeleton />
      ) : !shown.length ? (
        <div className="card">
          <Empty icon="users" title={people.length ? "Tiada padanan" : "Belum ada pengguna"} text={people.length ? "Cuba carian lain." : roles.length ? "Tekan Daftar untuk tambah pengguna pertama." : undefined} />
        </div>
      ) : (
        <div className="card flush">
          <table className="table">
            <thead>
              <tr>
                <th>Nama</th>
                <th>Peranan</th>
                <th className="hide-sm">Tempat</th>
                <th className="hide-sm">Telefon</th>
                <th aria-label="Buka" />
              </tr>
            </thead>
            <tbody>
              {shown.map((p) => (
                <tr key={p.id} onClick={() => setView(p)}>
                  <td>
                    <span className="cell-person">
                      <Avatar name={p.name} src={p.photo_key} />
                      <span>
                        <b>{p.name}</b>
                        <small className="show-sm">{place(p)}</small>
                      </span>
                    </span>
                  </td>
                  <td>
                    <span className={`pill role-${p.role}`}>{ROLE_LABEL[p.role]}</span>
                  </td>
                  <td className="hide-sm">{place(p)}</td>
                  <td className="hide-sm mono">{p.phone}</td>
                  <td className="end">
                    <button className="icon-btn" aria-label={`Lihat ${p.name}`} onClick={() => setView(p)}>
                      <Icon name="chevron" size={18} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {view && (
        <Drawer
          title={view.name}
          subtitle={ROLE_LABEL[view.role]}
          onClose={() => {
            setView(null);
            setReset("");
          }}
        >
          <dl className="facts">
            <dt>No. IC</dt>
            <dd className="mono">{view.ic_no}</dd>
            <dt>Telefon</dt>
            <dd className="mono">{view.phone}</dd>
            <dt>Tempat</dt>
            <dd>{place(view)}</dd>
            {view.recruiter_name && (
              <>
                <dt>Direkrut oleh</dt>
                <dd>{view.recruiter_name}</dd>
              </>
            )}
          </dl>
          <div className="pair">
            {view.photo_key && (
              <figure>
                <img src={fileUrl(view.photo_key)} alt="Gambar diri" />
                <figcaption>Gambar diri</figcaption>
              </figure>
            )}
            {view.ic_key && (
              <figure>
                <img src={fileUrl(view.ic_key)} alt="Gambar IC" />
                <figcaption>Gambar IC</figcaption>
              </figure>
            )}
          </div>
          {RESETS[actor]?.includes(view.role) && (
            <div className="reset">
              <h3>Tukar kata laluan</h3>
              <p className="muted">Guna bila {view.name} lupa kata laluan. Dia akan dilog keluar dan perlu log masuk dengan kata laluan baru.</p>
              <Field label="Kata laluan baru" type="password" value={reset} onChange={setReset} autoComplete="new-password" hint="Sekurang-kurangnya 8 aksara" />
              <button type="button" className="btn primary" disabled={reset.length < 8 || resetBusy} onClick={resetPassword}>
                <Icon name="key" size={18} /> {resetBusy ? "Menyimpan…" : "Simpan kata laluan"}
              </button>
            </div>
          )}
        </Drawer>
      )}

      {open && (
        <Drawer title="Daftar pengguna" subtitle="3 langkah ringkas" onClose={() => setOpen(false)}>
          <Steps
            submitLabel="Simpan pengguna"
            onSubmit={save}
            steps={[
              {
                title: "Maklumat",
                ready: !!form.name && form.ic_no.replace(/\D/g, "").length === 12 && form.phone.length >= 10,
                body: (
                  <>
                    <Field label="Nama penuh (ikut IC)" value={form.name} onChange={set("name")} autoComplete="off" />
                    <Field label="No. IC" value={form.ic_no} onChange={set("ic_no")} inputMode="numeric" placeholder="900101021234" hint="12 digit, tanpa sengkang" />
                    <Field label="No. telefon" value={form.phone} onChange={set("phone")} inputMode="tel" placeholder="0123456789" hint="Digunakan untuk log masuk" />
                  </>
                ),
              },
              {
                title: "Gambar",
                ready: !!form.photo_key && !!form.ic_key,
                body: (
                  <div className="pair">
                    <PhotoField label="Gambar muka" value={form.photo_key} onChange={set("photo_key")} company={company} shot="face" />
                    <PhotoField label="Gambar IC" value={form.ic_key} onChange={set("ic_key")} company={company} shot="ic" />
                  </div>
                ),
              },
              {
                title: "Peranan",
                ready: placeReady,
                body: (
                  <>
                    <div className="role-grid" role="radiogroup" aria-label="Peranan">
                      {roles.map((r) => (
                        <button key={r} type="button" role="radio" aria-checked={form.role === r} className={form.role === r ? "role-opt on" : "role-opt"} onClick={() => setForm({ ...form, role: r, state: "", branch_id: "", recruited_by: "" })}>
                          {ROLE_LABEL[r]}
                        </button>
                      ))}
                    </div>
                    {pickState && <Select label="Negeri" value={form.state} onChange={(v) => setForm({ ...form, state: v, recruited_by: "" })} options={STATES.map((s) => ({ value: s, label: s }))} />}
                    {pickBranch && <Select label="Cawangan" value={form.branch_id} onChange={set("branch_id")} options={branches.map((b) => ({ value: b.id, label: `${b.code} · ${b.name}` }))} />}
                    {pickRecruiter && form.state && <Select label="Direkrut oleh agent" placeholder="Tiada (agent terus)" value={form.recruited_by} onChange={set("recruited_by")} options={recruiters.map((p) => ({ value: p.id, label: p.name }))} />}
                    <Field label="Kata laluan awal" value={form.password} onChange={set("password")} autoComplete="off" hint="Sekurang-kurangnya 8 aksara. Pengguna boleh tukar di Profil." />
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
