/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useEffect, useState } from "react";
import { STATES } from "../../shared/roles";
import { api, type Branch, type Me, type Person } from "../api";
import { Field, Select, Sheet, Steps } from "../ui";

const EMPTY = { name: "", code: "", state: "", partner_id: "", address: "", phone: "" };

export default function Branches({ me, company }: { me: Me; company: number }) {
  const [list, setList] = useState<Branch[]>([]);
  const [partners, setPartners] = useState<Person[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const set = (key: keyof typeof form) => (value: string) => setForm({ ...form, [key]: value });
  const isPartner = me.user.role === "partner";
  const canAdd = ["owner", "hq", "partner"].includes(me.user.role);

  const load = () => api<Branch[]>(`/branches?company=${company}`).then(setList);

  useEffect(() => {
    load();
    if (!isPartner && canAdd) api<Person[]>(`/users?company=${company}`).then((all) => setPartners(all.filter((p) => p.role === "partner")));
  }, [company]);

  async function save() {
    await api("/branches", { body: { ...form, company_id: company } });
    setOpen(false);
    setForm(EMPTY);
    load();
  }

  const statePartners = partners.filter((p) => p.state === form.state);

  return (
    <section>
      <div className="head">
        <h1>Cawangan</h1>
        {canAdd && <button onClick={() => setOpen(true)}>+ Cawangan</button>}
      </div>
      <ul className="list">
        {list.map((b) => (
          <li key={b.id}>
            <span className="tag">{b.code}</span>
            <div>
              <b>{b.name}</b>
              <small>
                {b.state} · Partner: {b.partner_name ?? "-"} · Manager: {b.manager_name ?? "-"}
              </small>
            </div>
          </li>
        ))}
        {!list.length && <li className="muted">Belum ada cawangan.</li>}
      </ul>

      {open && (
        <Sheet title="Tambah cawangan" onClose={() => setOpen(false)}>
          <Steps
            submitLabel="Simpan cawangan"
            onSubmit={save}
            steps={[
              {
                title: "Maklumat",
                ready: !!form.name && !!form.code,
                body: (
                  <>
                    <Field label="Nama cawangan" value={form.name} onChange={set("name")} placeholder="Qudani Jewels - Alor Setar" />
                    <Field label="Kod cawangan (1-4 huruf)" value={form.code} onChange={(v) => set("code")(v.toUpperCase().slice(0, 4))} placeholder="AS" />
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
                          <Select label="Partner (pilihan)" value={form.partner_id} onChange={set("partner_id")} options={statePartners.map((p) => ({ value: p.id, label: p.name }))} />
                        </>
                      ),
                    },
                  ]),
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
            ]}
          />
        </Sheet>
      )}
    </section>
  );
}
