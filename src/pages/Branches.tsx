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
  const toast = useToast();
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
    toast(`Cawangan ${form.name} ditambah`);
    setOpen(false);
    setForm(EMPTY);
    load();
  }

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
                <span className="pill">{b.state}</span>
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
            </article>
          ))}
        </div>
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
                    <Field label="Nama cawangan" value={form.name} onChange={set("name")} placeholder="Qudani Jewels - Alor Setar" />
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
                    <Field label="Alamat" value={form.address} onChange={set("address")} />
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
