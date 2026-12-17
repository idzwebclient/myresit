/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useEffect, useState } from "react";
import type { Heir } from "../../shared/heirs";
import { CREATES, NEEDS_BRANCH, NEEDS_STATE, ROLE_LABEL, type Role, STATES } from "../../shared/roles";
import { api, peek, type Branch, fileUrl, type Me, type Person } from "../api";
import { useFeature } from "../features";
import ChangeRequests from "../ChangeRequests";
import PayBalance from "../PayBalance";
import { Icon } from "../icons";
import { Avatar, Drawer, Empty, Field, PageHead, PhotoField, Search, Select, Skeleton, Steps, useToast } from "../ui";

const MANAGES: Partial<Record<Role, Role[]>> = {
  owner: ["admin", "hq", "partner", "manager", "staff", "agent"],
  admin: ["hq", "partner", "manager", "staff", "agent"],
  hq: ["partner", "manager", "staff", "agent"],
  partner: ["manager", "staff", "agent"],
  manager: ["staff"],
};

const EMPTY = { name: "", ic_no: "", phone: "", photo_key: "", ic_key: "", role: "", state: "", branch_id: "", recruited_by: "", password: "" };
const ADMIN = { name: "", ic_no: "", phone: "", password: "" };

export default function Users({ me, company }: { me: Me; company: number }) {
  const [list, setList] = useState<Person[] | null>(() => peek<Person[]>(`/users?company=${company}`) ?? null);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<Person | null>(null);
  const [heirs, setHeirs] = useState<Heir[] | null>(null);
  const seesHeirs = ["owner", "admin", "hq"].includes(me.user.role);
  useEffect(() => {
    setHeirs(null);
    if (view?.role === "agent" && seesHeirs) api<Heir[]>(`/heirs/${view.id}`).then(setHeirs);
  }, [view?.id]);
  const [form, setForm] = useState(EMPTY);
  const [query, setQuery] = useState("");
  const [reset, setReset] = useState("");
  const [info, setInfo] = useState({ name: "", phone: "" });
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<Role | "">("");
  const [admins, setAdmins] = useState<Person[] | null>(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminForm, setAdminForm] = useState(ADMIN);
  const toast = useToast();
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const actor = me.user.role;
  const isAgent = actor === "agent";
  const isOwner = actor === "owner";
  const agentOn = useFeature("agent");
  const roles = CREATES[actor].filter((r) => r !== "admin" && (agentOn || r !== "agent"));
  const role = form.role as Role;
  const pickState = NEEDS_STATE.includes(role) && !["partner", "agent"].includes(actor);
  const pickBranch = NEEDS_BRANCH.includes(role) && actor !== "manager";
  const pickRecruiter = role === "agent" && actor !== "agent";
  const people = list ?? [];
  const recruiters = people.filter((p) => p.role === "agent" && p.state === form.state);
  const present = [...new Set(people.map((p) => p.role))];
  const q = query.trim().toLowerCase();
  const shown = people.filter((p) => (!filter || p.role === filter) && (!q || `${p.name} ${p.phone} ${p.ic_no}`.toLowerCase().includes(q)));

  const canManage = !!view && !!MANAGES[actor]?.includes(view.role);
  const infoChanged = !!view && (info.name.trim() !== view.name || info.phone.trim() !== view.phone);

  function openView(p: Person) {
    setView(p);
    setInfo({ name: p.name, phone: p.phone });
    setReset("");
  }

  async function act(task: () => Promise<unknown>, message: string, after?: () => void) {
    setBusy(true);
    try {
      await task();
      toast(message);
      after?.();
      const [next, team] = await Promise.all([api<Person[]>(`/users?company=${company}`), isOwner ? api<Person[]>("/users/admins") : Promise.resolve([])]);
      setList(next);
      if (isOwner) setAdmins(team);
      setView((v) => (v ? ([...next, ...team].find((p) => p.id === v.id) ?? null) : v));
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const saveInfo = () => act(() => api(`/users/${view!.id}`, { method: "PATCH", body: { ...info, active: !!view!.active } }), "Maklumat disimpan");

  const toggleActive = () => {
    const next = !view!.active;
    const ask = next
      ? `Aktifkan semula ${view!.name}?`
      : view!.role === "agent"
        ? `Nyahaktifkan ${view!.name}? Dia tidak boleh log masuk lagi. Semua customernya dilepaskan dan agent di bawahnya jadi tanpa perekrut. Ini kekal walaupun dia diaktifkan semula.`
        : `Nyahaktifkan ${view!.name}? Dia tidak boleh log masuk lagi sehingga diaktifkan semula.`;
    if (!confirm(ask)) return;
    act(() => api(`/users/${view!.id}`, { method: "PATCH", body: { name: view!.name, phone: view!.phone, active: next } }), next ? `${view!.name} diaktifkan` : `${view!.name} dinyahaktifkan`);
  };

  const resetPassword = () =>
    act(() => api(`/users/${view!.id}/password`, { method: "PATCH", body: { password: reset } }), `Kata laluan ${view!.name} ditukar. Beritahu kata laluan baru kepadanya.`, () => setReset(""));

  const load = () => api<Person[]>(`/users?company=${company}`).then(setList);
  const loadAdmins = () => api<Person[]>("/users/admins").then(setAdmins);

  useEffect(() => {
    if (isOwner) loadAdmins();
  }, []);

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

  const saveAdmin = () =>
    act(() => api("/users", { body: { ...adminForm, role: "admin" } }), `${adminForm.name} berjaya didaftarkan sebagai Admin`, () => {
      setAdminOpen(false);
      setAdminForm(ADMIN);
    });

  const adminReady = !!adminForm.name.trim() && adminForm.ic_no.replace(/\D/g, "").length === 12 && adminForm.phone.length >= 10 && adminForm.password.length >= 8;

  const placeReady = !!role && (!pickState || !!form.state) && (!pickBranch || !!form.branch_id) && form.password.length >= 8;
  const place = (p: Person) => p.branch_name ?? p.state ?? "—";

  const table = (items: Person[]) => (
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
          {items.map((p) => (
            <tr key={p.id} onClick={() => openView(p)}>
              <td>
                <span className="cell-person">
                  <Avatar name={p.name} src={p.photo_key} />
                  <span>
                    <b>{p.name}</b>
                    {p.code && <small className="mono">{p.code}</small>}
                    <small className="show-sm">{place(p)}</small>
                  </span>
                </span>
              </td>
              <td>
                <span className={`pill role-${p.role}`}>{ROLE_LABEL[p.role]}</span>
                {!p.active && <span className="pill bad">Tidak aktif</span>}
              </td>
              <td className="hide-sm">{place(p)}</td>
              <td className="hide-sm mono">{p.phone}</td>
              <td className="end">
                <button className="icon-btn" aria-label={`Lihat ${p.name}`} onClick={() => openView(p)}>
                  <Icon name="chevron" size={18} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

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

      {isOwner && (
        <div className="admins">
          <div className="card-head">
            <h2>Admin sistem</h2>
            <button className="btn" onClick={() => setAdminOpen(true)}>
              <Icon name="plus" size={18} /> Daftar Admin
            </button>
          </div>
          <p className="muted">Admin bantu Owner urus semua syarikat. Admin tidak boleh buang data dummy, gantung syarikat, ubah ciri syarikat atau urus Admin lain.</p>
          <ChangeRequests company={null} onDecided={loadAdmins} />
          {!admins ? <Skeleton /> : admins.length ? table(admins) : null}
        </div>
      )}

      {!isAgent && <ChangeRequests company={company} onDecided={load} />}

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
        table(shown)
      )}

      {view && (
        <Drawer
          title={view.name}
          subtitle={view.active ? ROLE_LABEL[view.role] : `${ROLE_LABEL[view.role]} · Tidak aktif`}
          onClose={() => setView(null)}
        >
          <dl className="facts">
            <dt>Kod</dt>
            <dd>
              <span className="code">{view.code ?? "—"}</span>
            </dd>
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
          {heirs && (
            <div className="heir-list">
              <h3>Waris / penama</h3>
              {heirs.length ? (
                heirs.map((h, i) => (
                  <dl key={i} className="facts">
                    <dt>Nama</dt>
                    <dd>{h.name}</dd>
                    <dt>Hubungan</dt>
                    <dd>{h.relation}</dd>
                    <dt>No. IC</dt>
                    <dd className="mono">{h.ic_no}</dd>
                    <dt>Telefon</dt>
                    <dd className="mono">{h.phone}</dd>
                  </dl>
                ))
              ) : (
                <p className="muted">Agent ini belum isi maklumat waris.</p>
              )}
            </div>
          )}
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
          {view.role === "agent" && actor === "hq" && <PayBalance agentId={view.id} agentName={view.name} company={company} />}
          {canManage && (
            <div className="reset">
              <h3>Ubah maklumat</h3>
              <Field caps="title" label="Nama penuh" value={info.name} onChange={(v) => setInfo({ ...info, name: v })} />
              <Field label="No. telefon (untuk log masuk)" value={info.phone} onChange={(v) => setInfo({ ...info, phone: v })} inputMode="tel" />
              <button type="button" className="btn primary" disabled={!infoChanged || busy} onClick={saveInfo}>
                <Icon name="check" size={18} /> Simpan maklumat
              </button>
            </div>
          )}
          {canManage && (
            <div className="reset">
              <h3>Tukar kata laluan</h3>
              <p className="muted">Guna bila {view.name} lupa kata laluan. Dia akan dilog keluar, log masuk dengan kata laluan baru, kemudian perlu menukarnya sendiri.</p>
              <Field label="Kata laluan baru" type="password" value={reset} onChange={setReset} autoComplete="new-password" hint="Sekurang-kurangnya 8 aksara" />
              <button type="button" className="btn primary" disabled={reset.length < 8 || busy} onClick={resetPassword}>
                <Icon name="key" size={18} /> Simpan kata laluan
              </button>
            </div>
          )}
          {canManage && ["owner", "admin", "hq", "partner"].includes(actor) && (
            <div className="reset">
              <h3>Status akaun</h3>
              <p className="muted">
                {view.active ? "Nyahaktifkan bila pengguna berhenti kerja. Rekod resitnya kekal." : "Akaun ini tidak aktif dan tidak boleh log masuk."}
              </p>
              <button type="button" className={view.active ? "btn danger" : "btn primary"} disabled={busy} onClick={toggleActive}>
                {view.active ? "Nyahaktifkan akaun" : "Aktifkan semula"}
              </button>
            </div>
          )}
        </Drawer>
      )}

      {adminOpen && (
        <Drawer title="Daftar Admin" subtitle="Admin tidak terikat pada mana-mana syarikat" onClose={() => setAdminOpen(false)}>
          <div className="steps">
            <div className="steps-body">
              <Field caps="title" label="Nama penuh (ikut IC)" value={adminForm.name} onChange={(v) => setAdminForm((f) => ({ ...f, name: v }))} autoComplete="off" />
              <Field label="No. IC" value={adminForm.ic_no} onChange={(v) => setAdminForm((f) => ({ ...f, ic_no: v }))} inputMode="numeric" placeholder="900101021234" hint="12 digit, tanpa sengkang" />
              <Field label="No. telefon" value={adminForm.phone} onChange={(v) => setAdminForm((f) => ({ ...f, phone: v }))} inputMode="tel" placeholder="0123456789" hint="Digunakan untuk log masuk" />
              <Field label="Kata laluan awal" value={adminForm.password} onChange={(v) => setAdminForm((f) => ({ ...f, password: v }))} autoComplete="off" hint="Sekurang-kurangnya 8 aksara. Admin perlu tukar selepas log masuk." />
            </div>
            <div className="drawer-foot">
              <button type="button" className="btn ghost" onClick={() => setAdminOpen(false)}>
                Batal
              </button>
              <button type="button" className="btn primary" disabled={!adminReady || busy} onClick={saveAdmin}>
                {busy ? "Menyimpan…" : "Simpan Admin"}
              </button>
            </div>
          </div>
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
                    <Field caps="title" label="Nama penuh (ikut IC)" value={form.name} onChange={set("name")} autoComplete="off" />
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
