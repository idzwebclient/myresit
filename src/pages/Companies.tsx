/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useState } from "react";
import { api, type Company, fileUrl } from "../api";
import { Icon } from "../icons";
import { Drawer, Empty, Field, PageHead, PhotoField, Steps, useToast } from "../ui";

const EMPTY = { name: "", code: "", ssm: "", address: "", phone: "", logo_key: "" };

export default function Companies({ list, reload }: { list: Company[]; reload: () => void }) {
  const [open, setOpen] = useState(false);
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

  return (
    <section>
      <PageHead
        title="Syarikat"
        subtitle={`${list.length} syarikat menggunakan myrisit`}
        action={
          <button className="btn primary" onClick={() => setOpen(true)}>
            <Icon name="plus" size={18} /> Syarikat
          </button>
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
              </div>
            </article>
          ))}
        </div>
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
                    <Field label="Nama syarikat" value={form.name} onChange={set("name")} placeholder="Qudani Jewels" />
                    <Field label="Kod resit" value={form.code} onChange={(v) => set("code")(v.toUpperCase().slice(0, 4))} placeholder="QJ" hint="2-4 huruf, unik bagi setiap syarikat" />
                    <Field label="No. SSM" value={form.ssm} onChange={set("ssm")} />
                  </>
                ),
              },
              {
                title: "Hubungan",
                ready: true,
                body: (
                  <>
                    <Field label="Alamat" value={form.address} onChange={set("address")} />
                    <Field label="No. telefon" value={form.phone} onChange={set("phone")} inputMode="tel" />
                  </>
                ),
              },
              {
                title: "Logo",
                ready: true,
                body: <PhotoField label="Logo syarikat" value={form.logo_key} onChange={set("logo_key")} kind="logo" />,
              },
            ]}
          />
        </Drawer>
      )}
    </section>
  );
}
