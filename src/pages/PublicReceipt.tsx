/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useEffect, useState } from "react";
import { api, type ReceiptDetail } from "../api";
import { Icon } from "../icons";
import ReceiptView from "../ReceiptView";

export default function PublicReceipt({ token }: { token: string }) {
  const [r, setR] = useState<ReceiptDetail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<ReceiptDetail>(`/public/r/${token}`)
      .then((data) => {
        setR(data);
        document.title = `${data.number} · ${data.company}`;
      })
      .catch((e) => setError(e.message));
  }, [token]);

  return (
    <main className="public">
      {error ? (
        <div className="card notice">
          <b>Resit tidak dijumpai</b>
          <p className="muted">Pastikan link yang diterima lengkap.</p>
        </div>
      ) : !r ? (
        <div className="boot" aria-busy="true" />
      ) : (
        <>
          <div className="send no-print">
            <button className="btn primary" onClick={() => print()}>
              <Icon name="print" size={18} /> Simpan PDF / Cetak
            </button>
          </div>
          <ReceiptView r={r} media={(kind) => `/api/public/r/${token}/${kind}`} />
        </>
      )}
    </main>
  );
}
