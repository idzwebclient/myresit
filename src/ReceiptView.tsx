/*! © Trulab Production. Developed by Trulab Studio Division. */
import type { ReceiptDetail } from "./api";
import { grams, rm } from "./format";
import { Icon } from "./icons";

type Media = "item" | "ic" | "video" | "logo";

const METAL = { emas: "Emas", suasa: "Suasa", perak: "Perak" };

export const publicLink = (r: ReceiptDetail) => `${location.origin}/r/${r.token}`;

const waNumber = (phone: string) => `6${phone.replace(/\D/g, "")}`;

export function waLink(r: ReceiptDetail, to: "customer" | "agent") {
  const total = grams(r.gold_g + r.suasa_g + r.silver_g);
  const text =
    to === "customer"
      ? `Assalamualaikum ${r.customer},\nTerima kasih kerana berurusan dengan ${r.company} (${r.branch}).\n\nNo. resit: ${r.number}\nBaki dibayar: ${rm(r.paid_sen)}\n\nResit penuh: ${publicLink(r)}`
      : `Hai ${r.agent},\nCustomer anda ${r.customer} (${r.phone}) telah berurusan di ${r.branch}.\n\nNo. resit: ${r.number}\nBerat: ${total}\n\nResit penuh: ${publicLink(r)}`;
  return `https://wa.me/${waNumber(to === "customer" ? r.phone : r.agent_phone!)}?text=${encodeURIComponent(text)}`;
}

export default function ReceiptView({ r, media }: { r: ReceiptDetail; media: (kind: Media) => string }) {
  const pajak = r.kind === "pajak";
  return (
    <article className="doc">
      <header className="doc-head">
        {r.logo_key ? <img src={media("logo")} alt={r.company} /> : <span className="mark"><Icon name="gem" size={22} /></span>}
        <div>
          <b>{r.company}</b>
          {r.ssm && <small>SSM {r.ssm}</small>}
          <small>{r.branch_address || r.company_address}</small>
          <small>Tel {r.branch_phone || r.company_phone}</small>
        </div>
      </header>

      <div className="doc-title">
        <h2>{pajak ? "Resit Tebus Surat Pajak" : "Resit Belian"}</h2>
        <span className="mono">{r.number}</span>
      </div>

      <dl className="doc-grid">
        <dt>Tarikh</dt>
        <dd>{r.created_at.slice(0, 16)}</dd>
        <dt>Cawangan</dt>
        <dd>{r.branch}</dd>
        <dt>Dikendalikan</dt>
        <dd>{r.staff}</dd>
        {r.agent && (
          <>
            <dt>Agent</dt>
            <dd>{r.agent}</dd>
          </>
        )}
      </dl>

      <h3>Maklumat customer</h3>
      <dl className="doc-grid">
        <dt>Nama</dt>
        <dd>{r.customer}</dd>
        <dt>No. IC</dt>
        <dd className="mono">{r.ic_no}</dd>
        <dt>Telefon</dt>
        <dd className="mono">{r.phone}</dd>
        {r.address && (
          <>
            <dt>Alamat</dt>
            <dd>{r.address}</dd>
          </>
        )}
        {r.note && (
          <>
            <dt>Catatan</dt>
            <dd>{r.note}</dd>
          </>
        )}
      </dl>

      <h3>Barang</h3>
      <table className="doc-items">
        <thead>
          <tr>
            <th>Jenis</th>
            <th className="r">Berat</th>
            <th className="r">Harga/g</th>
            <th className="r">Jumlah</th>
          </tr>
        </thead>
        <tbody>
          {r.items.map((it, i) => (
            <tr key={i}>
              <td>
                {METAL[it.metal]} {it.purity !== "Suasa" && it.purity}
              </td>
              <td className="r">{grams(it.weight_g)}</td>
              <td className="r">{rm(it.price_sen)}</td>
              <td className="r">{rm(it.amount_sen)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="doc-sum">
        <dt>Nilai barang</dt>
        <dd>{rm(r.value_sen)}</dd>
        {pajak && (
          <>
            <dt>Institusi</dt>
            <dd>{r.institution}</dd>
            <dt>Nilai pinjaman</dt>
            <dd>{rm(r.loan_sen)}</dd>
            <dt>Jumlah tebus</dt>
            <dd>− {rm(r.redeem_sen)}</dd>
          </>
        )}
        {r.cash_sen > 0 && (
          <>
            <dt>Tunai</dt>
            <dd>{rm(r.cash_sen)}</dd>
          </>
        )}
        {r.transfer_sen > 0 && (
          <>
            <dt>Bank transfer</dt>
            <dd>{rm(r.transfer_sen)}</dd>
            <dt>Akaun</dt>
            <dd>
              {r.bank_name} · <span className="mono">{r.bank_account}</span> · {r.bank_holder}
            </dd>
          </>
        )}
        <dt className="total">Baki dibayar</dt>
        <dd className="total">{rm(r.paid_sen)}</dd>
      </dl>

      <h3>Bukti</h3>
      <div className="doc-proof">
        <figure>
          <img src={media("item")} alt="Gambar barang" loading="lazy" />
          <figcaption>Gambar barang</figcaption>
        </figure>
        <figure>
          <img src={media("ic")} alt="Gambar IC customer" loading="lazy" />
          <figcaption>Gambar IC</figcaption>
        </figure>
        <figure className="doc-video">
          <video src={media("video")} controls playsInline preload="metadata" />
          <figcaption>Video akuan</figcaption>
        </figure>
      </div>
      <p className="doc-print-note">Video akuan boleh ditonton di {publicLink(r)}</p>
    </article>
  );
}
