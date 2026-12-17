/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useState } from "react";
import { api, type Company, fileUrl } from "../api";
import { Icon } from "../icons";
import { Drawer, Empty, Field, PageHead, PhotoField, Steps, useToast } from "../ui";

const EMPTY = { name: "", code: "", ssm: "", address: "", phone: "", logo_key: "" };

export default function Companies({ list, reload, owner }: { list: Company[]; reload: () => void; owner: boolean }) {
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Company | null>(null);
  const [draft, setDraft] = useState({ name: "", ssm: "", address: "", phone: "", logo_key: "", active: true });
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const toast = useToast();
  const set = (key: keyof typeof form) => (value: string) => setForm({ ...form, [key]: value });

  async function save() {
    await api("/companies", { body: form });
    toast(`${form.name} ditambah`);
    setOpen(false);
    setForm(EMPTY);
    reload();
  }

  function openEdit(co: Company) {
    setEdit(co);
    setDraft({ name: co.name, ssm: co.ssm ?? "", address: co.address ?? "", phone: co.phone ?? "", logo_key: co.logo_key ?? "", active: !!co.active });
  }

  async function saveEdit() {
    setBusy(true);
    try {
      await api(`/companies/${edit!.id}`, { method: "PATCH", body: draft });
      toast(`${draft.name} disimpan`);
      setEdit(null);
      reload();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const changed =
    !!edit &&
    (draft.name !== edit.name || draft.ssm !== (edit.ssm ?? "") || draft.address !== (edit.address ?? "") || draft.phone !== (edit.phone ?? "") || draft.logo_key !== (edit.logo_key ?? "") || draft.active !== !!edit.active);

  return (
    <section>
      <PageHead
        title="Syarikat"
        subtitle={owner ? `${list.length} syarikat menggunakan myrisit` : "Maklumat ini dipaparkan pada letterhead resit"}
        action={
          owner && (
            <button className="btn primary" onClick={() => setOpen(true)}>
              <Icon name="plus" size={18} /> Syarikat
            </button>
          )
        }
      />

      {!list.length ? (
        <div className="card">
          <Empty icon="building" title="Belum ada syarikat" text="Setiap syarikat ada logo, SSM dan kod resit sendiri." />
        </div>
      ) : (
        <div className="grid">
          {list.map((co) => (
            <article key={co.id} className="card company">
              <div className="company-logo">{co.logo_key ? <img src={fileUrl(co.logo_key)} alt={`Logo ${co.name}`} /> : <Icon name="building" size={28} />}</div>
              <div>
                <h3>{co.name}</h3>
                <p className="muted">{co.address || "Tiada alamat"}</p>
                <div className="meta">
                  <span className="code">{co.code}</span>
                  <span className="pill">SSM {co.ssm || "—"}</span>
                  <span className={co.active ? "pill ok" : "pill"}>{co.active ? "Aktif" : "Digantung"}</span>
                </div>
                <button type="button" className="btn ghost sm" onClick={() => openEdit(co)}>
                  Ubah
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {edit && (
        <Drawer title="Ubah syarikat" subtitle={`Kod resit ${edit.code} (tidak boleh diubah)`} onClose={() => setEdit(null)}>
          <div className="steps">
            <div className="steps-body">
              <Field caps="title" label="Nama syarikat" value={draft.name} onChange={(v) => setDraft({ ...draft, name: v })} />
              <Field caps="upper" label="No. SSM" value={draft.ssm} onChange={(v) => setDraft({ ...draft, ssm: v })} />
              <Field caps="title" label="Alamat" value={draft.address} onChange={(v) => setDraft({ ...draft, address: v })} />
              <Field label="No. telefon" value={draft.phone} onChange={(v) => setDraft({ ...draft, phone: v })} inputMode="tel" />
              <PhotoField label="Logo syarikat" value={draft.logo_key} onChange={(v) => setDraft({ ...draft, logo_key: v })} shot="logo" />
              {owner && (
                <label className="check">
                  <input type="checkbox" checked={!draft.active} onChange={(e) => setDraft({ ...draft, active: !e.target.checked })} />
                  Gantung syarikat (semua pengguna tidak boleh guna sistem)
                </label>
              )}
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
        <Drawer title="Tambah syarikat" subtitle="3 langkah ringkas" onClose={() => setOpen(false)}>
          <Steps
            submitLabel="Simpan syarikat"
            onSubmit={save}
            steps={[
              {
                title: "Maklumat",
                ready: !!form.name && form.code.length >= 2,
                body: (
                  <>
                    <Field caps="title" label="Nama syarikat" value={form.name} onChange={set("name")} placeholder="Qudani Jewels" />
                    <Field label="Kod resit" value={form.code} onChange={(v) => set("code")(v.toUpperCase().slice(0, 4))} placeholder="QJ" hint="2-4 huruf, unik bagi setiap syarikat" />
                    <Field caps="upper" label="No. SSM" value={form.ssm} onChange={set("ssm")} />
                  </>
                ),
              },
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
              {
                title: "Logo",
                ready: true,
                body: <PhotoField label="Logo syarikat" value={form.logo_key} onChange={set("logo_key")} shot="logo" />,
              },
            ]}
          />
        </Drawer>
      )}
    </section>
  );
}
