/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useState } from "react";
import { api, type Company, fileUrl } from "../api";
import { Field, PhotoField, Sheet, Steps } from "../ui";

const EMPTY = { name: "", code: "", ssm: "", address: "", phone: "", logo_key: "" };

export default function Companies({ list, reload }: { list: Company[]; reload: () => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const set = (key: keyof typeof form) => (value: string) => setForm({ ...form, [key]: value });

  async function save() {
    await api("/companies", { body: form });
    setOpen(false);
    setForm(EMPTY);
    reload();
  }

  return (
    <section>
      <div className="head">
        <h1>Syarikat</h1>
        <button onClick={() => setOpen(true)}>+ Syarikat</button>
      </div>
      <ul className="list">
        {list.map((co) => (
          <li key={co.id}>
            {co.logo_key ? <img src={fileUrl(co.logo_key)} alt="" className="logo" /> : <span className="logo" />}
            <div>
              <b>{co.name}</b>
              <small>
                Kod {co.code} · SSM {co.ssm || "-"} · {co.phone || "-"}
              </small>
            </div>
          </li>
        ))}
        {!list.length && <li className="muted">Belum ada syarikat.</li>}
      </ul>

      {open && (
        <Sheet title="Tambah syarikat" onClose={() => setOpen(false)}>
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
                    <Field label="Kod resit (2-4 huruf)" value={form.code} onChange={(v) => set("code")(v.toUpperCase().slice(0, 4))} placeholder="QJ" />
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
        </Sheet>
      )}
    </section>
  );
}
