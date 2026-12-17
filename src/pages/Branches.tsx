/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useEffect, useState } from "react";
import { STATES } from "../../shared/roles";
import { api, type Branch, type Me, type Person } from "../api";
import { Icon } from "../icons";
import { Drawer, Empty, Field, PageHead, Search, Select, Skeleton, Steps, useToast } from "../ui";

const EMPTY = { name: "", code: "", state: "", partner_id: "", address: "", phone: "" };

export default function Branches({ me, company }: { me: Me; company: number }) {
  const [list, setList] = useState<Branch[] | null>(null);
  const [partners, setPartners] = useState<Person[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [query, setQuery] = useState("");
  const [edit, setEdit] = useState<Branch | null>(null);
  const [draft, setDraft] = useState({ name: "", address: "", phone: "", active: true });
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));
  const isPartner = me.user.role === "partner";
  const canAdd = ["owner", "hq", "partner"].includes(me.user.role);
  const canEdit = ["owner", "hq"].includes(me.user.role);

  const load = () => api<Branch[]>(`/branches?company=${company}`).then(setList);

  useEffect(() => {
    load();
    if (!isPartner && canAdd) api<Person[]>(`/users?company=${company}`).then((all) => setPartners(all.filter((p) => p.role === "partner")));
  }, [company]);

  async function save() {
    await api("/branches", { body: { ...form, company_id: company } });
    toast(`Cawangan ${form.name} ditambah`);
    setOpen(false);
    setForm(EMPTY);
    load();
  }

  function openEdit(b: Branch) {
    setEdit(b);
    setDraft({ name: b.name, address: b.address ?? "", phone: b.phone ?? "", active: !!b.active });
  }

  async function saveEdit() {
    setBusy(true);
    try {
      await api(`/branches/${edit!.id}`, { method: "PATCH", body: { ...draft, company_id: company } });
      toast(`Cawangan ${draft.name} disimpan`);
      setEdit(null);
      await load();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const changed = !!edit && (draft.name !== edit.name || draft.address !== (edit.address ?? "") || draft.phone !== (edit.phone ?? "") || draft.active !== !!edit.active);
  const q = query.trim().toLowerCase();
  const shown = (list ?? []).filter((b) => !q || `${b.name} ${b.code} ${b.state}`.toLowerCase().includes(q));
  const statePartners = partners.filter((p) => p.state === form.state);

  return (
    <section>
      <PageHead
        title="Cawangan"
        subtitle={list ? `${list.length} cawangan` : "Memuatkan…"}
        action={
          canAdd && (
            <button className="btn primary" onClick={() => setOpen(true)}>
              <Icon name="plus" size={18} /> Cawangan
            </button>
          )
        }
      />

      {(list?.length ?? 0) > 3 && (
        <div className="toolbar">
          <Search value={query} onChange={setQuery} placeholder="Cari cawangan, kod atau negeri" />
        </div>
      )}

      {!list ? (
        <Skeleton />
      ) : !shown.length ? (
        <div className="card">
          <Empty icon="store" title={list.length ? "Tiada padanan" : "Belum ada cawangan"} text={canAdd && !list.length ? "Tambah cawangan pertama untuk mula." : undefined} />
        </div>
      ) : (
        <div className="grid">
          {shown.map((b) => (
            <article key={b.id} className="card branch">
              <header>
                <span className="code">{b.code}</span>
                <span className="pills">
                  {!b.active && <span className="pill bad">Tidak aktif</span>}
                  <span className="pill">{b.state}</span>
                </span>
              </header>
              <h3>{b.name}</h3>
              <dl className="mini">
                <dt>Partner</dt>
                <dd>{b.partner_name ?? "—"}</dd>
                <dt>Manager</dt>
                <dd>{b.manager_name ?? <span className="warn">Belum ada</span>}</dd>
                {b.phone && (
                  <>
                    <dt>Telefon</dt>
                    <dd className="mono">{b.phone}</dd>
                  </>
                )}
              </dl>
              {canEdit && (
                <footer className="card-foot">
                  <button type="button" className="btn ghost sm" onClick={() => openEdit(b)}>
                    Ubah maklumat
                  </button>
                </footer>
              )}
            </article>
          ))}
        </div>
      )}

      {edit && (
        <Drawer title="Ubah cawangan" subtitle={`${edit.code} · ${edit.state}`} onClose={() => setEdit(null)}>
          <div className="steps">
            <div className="steps-body">
              <Field caps="title" label="Nama cawangan" value={draft.name} onChange={(v) => setDraft({ ...draft, name: v })} />
              <Field caps="title" label="Alamat" value={draft.address} onChange={(v) => setDraft({ ...draft, address: v })} />
              <Field label="No. telefon" value={draft.phone} onChange={(v) => setDraft({ ...draft, phone: v })} inputMode="tel" />
              <label className="check">
                <input type="checkbox" checked={!draft.active} onChange={(e) => setDraft({ ...draft, active: !e.target.checked })} />
                Nyahaktifkan cawangan (resit baru tidak boleh dibuat di sini, rekod lama kekal)
              </label>
              <p className="muted">Kod cawangan dan negeri tidak boleh diubah kerana digunakan dalam nombor resit.</p>
            </div>
            <div className="drawer-foot">
              <button type="button" className="btn ghost" onClick={() => setEdit(null)}>
                Batal
              </button>
              <button type="button" className="btn primary" disabled={!changed || !draft.name.trim() || busy} onClick={saveEdit}>
                {busy ? "Menyimpan…" : "Simpan"}
              </button>
            </div>
          </div>
        </Drawer>
      )}

      {open && (
        <Drawer title="Tambah cawangan" subtitle={isPartner ? `Negeri ${me.user.state}` : "3 langkah ringkas"} onClose={() => setOpen(false)}>
          <Steps
            submitLabel="Simpan cawangan"
            onSubmit={save}
            steps={[
              {
                title: "Maklumat",
                ready: !!form.name && !!form.code,
                body: (
                  <>
                    <Field caps="title" label="Nama cawangan" value={form.name} onChange={set("name")} placeholder="Qudani Jewels - Alor Setar" />
                    <Field label="Kod cawangan" value={form.code} onChange={(v) => set("code")(v.toUpperCase().slice(0, 4))} placeholder="AS" hint="1-4 huruf. Jadi sebahagian nombor resit, contoh QJAS-000001" />
                  </>
                ),
              },
              ...(isPartner
                ? []
                : [
                    {
                      title: "Negeri",
                      ready: !!form.state,
                      body: (
                        <>
                          <Select label="Negeri" value={form.state} onChange={(v) => setForm({ ...form, state: v, partner_id: "" })} options={STATES.map((s) => ({ value: s, label: s }))} />
                          {form.state && <Select label="Partner negeri" placeholder="Tiada partner lagi" value={form.partner_id} onChange={set("partner_id")} options={statePartners.map((p) => ({ value: p.id, label: p.name }))} />}
                        </>
                      ),
                    },
                  ]),
              {
                title: "Hubungan",
                ready: true,
                body: (
                  <>
                    <Field caps="title" label="Alamat" value={form.address} onChange={set("address")} />
                    <Field label="No. telefon" value={form.phone} onChange={set("phone")} inputMode="tel" />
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
