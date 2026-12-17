/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useState } from "react";
import { FEATURES, type Feature } from "../../shared/features";
import { api, type Company, fileUrl } from "../api";
import FeatureSwitches from "../FeatureSwitches";
import { Icon } from "../icons";
import { Drawer, Empty, Field, PageHead, PhotoField, Steps, useToast } from "../ui";

const EMPTY = { name: "", ssm: "", address: "", phone: "", logo_key: "", features: [] as Feature[] };
const same = (a: Feature[], b: Feature[]) => a.length === b.length && a.every((k) => b.includes(k));

export default function Companies({ list, reload, global, owner }: { list: Company[]; reload: () => void; global: boolean; owner: boolean }) {
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Company | null>(null);
  const [draft, setDraft] = useState({ name: "", ssm: "", address: "", phone: "", logo_key: "", active: true, features: [] as Feature[] });
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const toast = useToast();
  const set = (key: Exclude<keyof typeof form, "features">) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  async function save() {
    await api("/companies", { body: form });
    toast(`${form.name} ditambah`);
    setOpen(false);
    setForm(EMPTY);
    reload();
  }

  function openEdit(co: Company) {
    setEdit(co);
    setDraft({ name: co.name, ssm: co.ssm ?? "", address: co.address ?? "", phone: co.phone ?? "", logo_key: co.logo_key ?? "", active: !!co.active, features: co.features });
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

  const demo = list.filter((co) => co.demo);

  async function clearDemo() {
    if (!confirm(`Buang ${demo.length} syarikat dummy berserta semua pengguna, cawangan, customer, resit, tuntutan dan gambarnya? Tindakan ini tidak boleh diundur.`)) return;
    setBusy(true);
    try {
      await api("/companies/demo", { method: "DELETE" });
      toast("Data dummy dibuang");
      reload();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const changed =
    !!edit &&
    (draft.name !== edit.name || draft.ssm !== (edit.ssm ?? "") || draft.address !== (edit.address ?? "") || draft.phone !== (edit.phone ?? "") || draft.logo_key !== (edit.logo_key ?? "") || draft.active !== !!edit.active || !same(draft.features, edit.features));

  return (
    <section>
      <PageHead
        title="Syarikat"
        subtitle={global ? `${list.length} syarikat menggunakan myresit` : "Maklumat ini dipaparkan pada letterhead resit"}
        action={
          global && (
            <button className="btn primary" onClick={() => setOpen(true)}>
              <Icon name="plus" size={18} /> Syarikat
            </button>
          )
        }
      />

      {owner && demo.length > 0 && (
        <div className="card notice">
          <b>Data dummy untuk ujian</b>
          <p className="muted">{demo.length} syarikat dummy sedang ada dalam sistem. Buang semuanya sebelum mula guna sebenar. Akaun owner dan syarikat sebenar tidak disentuh.</p>
          <button type="button" className="btn danger" disabled={busy} onClick={clearDemo}>
            {busy ? "Membuang…" : "Buang data dummy"}
          </button>
        </div>
      )}

      {!list.length ? (
        <div className="card">
          <Empty icon="building" title="Belum ada syarikat" text="Setiap syarikat ada logo, SSM dan kod resit sendiri." />
        </div>
      ) : (
        <div className="grid">
          {list.map((co) => (
            <article key={co.id} className="card company">
              <header className="company-head">
                <div className="company-logo">{co.logo_key ? <img src={fileUrl(co.logo_key)} alt={`Logo ${co.name}`} /> : <Icon name="building" size={26} />}</div>
                <div className="company-title">
                  <h3>{co.name}</h3>
                  <p className="muted">{co.address || "Tiada alamat"}</p>
                </div>
                {co.demo ? <span className="pill">Dummy</span> : null}
                <span className={co.active ? "pill ok" : "pill bad"}>{co.active ? "Aktif" : "Digantung"}</span>
              </header>
              <dl className="mini">
                <dt>Kod resit</dt>
                <dd>
                  <span className="code">{co.code}</span>
                </dd>
                <dt>No. SSM</dt>
                <dd className="mono">{co.ssm || "—"}</dd>
                <dt>Telefon</dt>
                <dd className="mono">{co.phone || "—"}</dd>
                <dt>Ciri</dt>
                <dd>
                  <span className="pills">
                    <span className="pill">Asas</span>
                    {FEATURES.filter((f) => co.features.includes(f.key)).map((f) => (
                      <span key={f.key} className="pill ok">
                        {f.label}
                      </span>
                    ))}
                  </span>
                </dd>
              </dl>
              <footer className="card-foot">
                <button type="button" className="btn ghost sm" onClick={() => openEdit(co)}>
                  Ubah maklumat
                </button>
              </footer>
            </article>
          ))}
        </div>
      )}

      {edit && (
        <Drawer title="Ubah syarikat" subtitle={`Kod ${edit.code} (automatik, tidak boleh diubah)`} onClose={() => setEdit(null)}>
          <div className="steps">
            <div className="steps-body">
              <Field caps="title" label="Nama syarikat" value={draft.name} onChange={(v) => setDraft({ ...draft, name: v })} />
              <Field caps="upper" label="No. SSM" value={draft.ssm} onChange={(v) => setDraft({ ...draft, ssm: v })} />
              <Field caps="title" label="Alamat" value={draft.address} onChange={(v) => setDraft({ ...draft, address: v })} />
              <Field label="No. telefon" value={draft.phone} onChange={(v) => setDraft({ ...draft, phone: v })} inputMode="tel" />
              <PhotoField label="Logo syarikat" value={draft.logo_key} onChange={(v) => setDraft({ ...draft, logo_key: v })} shot="logo" />
              {owner && <FeatureSwitches value={draft.features} onChange={(features) => setDraft({ ...draft, features })} />}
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
                ready: !!form.name.trim(),
                body: (
                  <>
                    <Field caps="title" label="Nama syarikat" value={form.name} onChange={set("name")} placeholder="Qudani Jewels" hint="Kod resit dijana automatik dari huruf awal nama, contoh Qudani Jewels jadi QJ" />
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
                title: "Logo & ciri",
                ready: true,
                body: (
                  <>
                    <PhotoField label="Logo syarikat" value={form.logo_key} onChange={set("logo_key")} shot="logo" />
                    {owner && <FeatureSwitches value={form.features} onChange={(features) => setForm((f) => ({ ...f, features }))} />}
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
