/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useEffect, useState } from "react";
import { ROLE_LABEL, type Role } from "../shared/roles";
import { api } from "./api";
import { Icon } from "./icons";
import { Field, useToast } from "./ui";

type Request = {
  id: number;
  name: string;
  phone: string;
  reason: string;
  created_at: string;
  old_name: string;
  old_phone: string;
  code: string | null;
  role: Role;
  company_id: number | null;
  branch_name: string | null;
  state: string | null;
};

export default function ChangeRequests({ company, onDecided }: { company: number | null; onDecided: () => void }) {
  const [list, setList] = useState<Request[]>([]);
  const [rejecting, setRejecting] = useState<number | null>(null);
  const [remark, setRemark] = useState("");
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const load = () => api<Request[]>("/changes").then((all) => setList(all.filter((r) => r.company_id === company)));

  useEffect(() => {
    load();
  }, [company]);

  async function decide(r: Request, approve: boolean) {
    setBusy(true);
    try {
      await api(`/changes/${r.id}/decide`, { body: { approve, remark: approve ? "" : remark } });
      toast(approve ? `Maklumat ${r.old_name} dikemas kini` : "Permohonan tidak diluluskan");
      setRejecting(null);
      setRemark("");
      await load();
      onDecided();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!list.length) return null;

  return (
    <div className="card changes">
      <div className="card-head">
        <h2>Permohonan tukar maklumat</h2>
        <span className="pill warn">{list.length} menunggu</span>
      </div>
      <ul>
        {list.map((r) => (
          <li key={r.id}>
            <div className="change-who">
              <b>{r.old_name}</b>
              <small>
                {ROLE_LABEL[r.role]}
                {r.code ? ` · ${r.code}` : ""} · {r.branch_name ?? r.state ?? "—"} · {r.created_at.slice(0, 16)}
              </small>
            </div>
            <dl className="mini">
              {r.name !== r.old_name && (
                <>
                  <dt>Nama</dt>
                  <dd>
                    {r.old_name} → <b>{r.name}</b>
                  </dd>
                </>
              )}
              {r.phone !== r.old_phone && (
                <>
                  <dt>Telefon</dt>
                  <dd className="mono">
                    {r.old_phone} → <b>{r.phone}</b>
                  </dd>
                </>
              )}
              {r.reason && (
                <>
                  <dt>Sebab</dt>
                  <dd>{r.reason}</dd>
                </>
              )}
            </dl>
            {rejecting === r.id ? (
              <div className="change-actions">
                <Field label="Sebab tidak lulus" value={remark} onChange={setRemark} />
                <button type="button" className="btn ghost" disabled={busy} onClick={() => setRejecting(null)}>
                  Batal
                </button>
                <button type="button" className="btn danger" disabled={busy || !remark.trim()} onClick={() => decide(r, false)}>
                  Sahkan tidak lulus
                </button>
              </div>
            ) : (
              <div className="change-actions">
                <button type="button" className="btn ghost" disabled={busy} onClick={() => setRejecting(r.id)}>
                  Tidak lulus
                </button>
                <button type="button" className="btn primary" disabled={busy} onClick={() => decide(r, true)}>
                  <Icon name="check" size={18} /> Luluskan
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
