/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useEffect, useState } from "react";
import { CREATES, ROLE_LABEL, type Role } from "../../shared/roles";
import { api, type Branch, type Me, type Person } from "../api";
import type { Page } from "../App";
import { Icon, type IconName } from "../icons";
import { PageHead, Skeleton } from "../ui";

const greet = () => {
  const h = new Date().getHours();
  return h < 12 ? "Selamat pagi" : h < 15 ? "Selamat tengah hari" : h < 19 ? "Selamat petang" : "Selamat malam";
};

export default function Home({ me, company, go }: { me: Me; company: number; go: (page: Page) => void }) {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [branches, setBranches] = useState<Branch[]>([]);
  const role = me.user.role;

  useEffect(() => {
    Promise.all([
      api<Person[]>(`/users?company=${company}`),
      role === "agent" ? Promise.resolve([]) : api<Branch[]>(`/branches?company=${company}`),
    ]).then(([p, b]) => {
      setPeople(p);
      setBranches(b);
    });
  }, [company]);

  const count = (r: Role) => people?.filter((p) => p.role === r).length ?? 0;
  const stats: { label: string; value: number; icon: IconName; show: boolean }[] = [
    { label: "Cawangan", value: branches.length, icon: "store", show: role !== "agent" },
    { label: "Partner", value: count("partner"), icon: "map", show: ["owner", "hq"].includes(role) },
    { label: "Manager", value: count("manager"), icon: "badge", show: ["owner", "hq", "partner"].includes(role) },
    { label: "Staff", value: count("staff"), icon: "users", show: role !== "agent" && role !== "staff" },
    { label: role === "agent" ? "Agent rekrut saya" : "Agent", value: count("agent"), icon: "shield", show: role !== "manager" && role !== "staff" },
  ];

  const actions: { label: string; text: string; icon: IconName; page: Page; show: boolean }[] = [
    { label: "Daftar pengguna", text: `Tambah ${CREATES[role].map((r) => ROLE_LABEL[r]).join(", ")}`, icon: "users", page: "users", show: CREATES[role].length > 0 },
    { label: "Tambah cawangan", text: "Kedai baru di bawah negeri", icon: "store", page: "branches", show: ["owner", "hq", "partner"].includes(role) },
    { label: "Profil & keselamatan", text: "Tukar kata laluan", icon: "key", page: "profile", show: true },
  ];

  return (
    <section>
      <PageHead title={`${greet()}, ${me.user.name.split(" ")[0]}`} subtitle={`${ROLE_LABEL[role]}${me.branch ? ` · ${me.branch.name}` : me.user.state ? ` · ${me.user.state}` : ""}`} />

      {!people ? (
        <Skeleton rows={3} />
      ) : (
        <div className="stats">
          {stats
            .filter((s) => s.show)
            .map((s) => (
              <div key={s.label} className="stat">
                <span className="stat-icon">
                  <Icon name={s.icon} />
                </span>
                <span className="stat-label">{s.label}</span>
                <b className="stat-value">{s.value}</b>
              </div>
            ))}
        </div>
      )}

      <h2 className="section-title">Tindakan pantas</h2>
      <div className="actions">
        {actions
          .filter((a) => a.show)
          .map((a) => (
            <button key={a.label} className="action" onClick={() => go(a.page)}>
              <span className="action-icon">
                <Icon name={a.icon} />
              </span>
              <span>
                <b>{a.label}</b>
                <small>{a.text}</small>
              </span>
              <Icon name="chevron" size={18} />
            </button>
          ))}
      </div>

      <div className="card soon">
        <span className="action-icon">
          <Icon name="receipt" />
        </span>
        <span>
          <b>Modul resit akan datang</b>
          <small className="muted">Resit beli emas, suasa, perak dan tebus surat pajak, dengan gambar, IC, video dan butang WhatsApp.</small>
        </span>
      </div>
    </section>
  );
}
