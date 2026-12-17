/*! © Trulab Production. Developed by Trulab Studio Division. */
import type { ReceiptDetail } from "./api";
import { useSize } from "./Camera";
import { dateOf, grams, rm, timeOf } from "./format";
import { Icon } from "./icons";

type Media = "item" | "ic" | "still" | "logo";

const PAGE_W = 794;
const PAGE_H = 1123;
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

export default function ReceiptView({ r, media }: { r: ReceiptDetail; media: (kind: Media) => string | null }) {
  const page = useSize<HTMLDivElement>();
  const scale = page.width ? Math.min(1, page.width / PAGE_W) : 1;
  const pajak = r.kind === "pajak";
  const weight = r.items.reduce((a, it) => a + it.weight_g, 0);
  const shot = (key: string | null, kind: Media) => (key ? <img src={media(kind)!} alt="" /> : <span className="doc-missing">Tiada gambar</span>);

  return (
    <div className="a4-wrap" ref={page.ref} style={{ height: PAGE_H * scale }}>
      <article className="doc" style={{ transform: `scale(${scale})` }}>
        <header className="lh">
          {r.logo_key ? <img src={media("logo")!} alt={r.company} /> : <span className="mark"><Icon name="gem" size={34} /></span>}
          <b>{r.company}</b>
          <small>{r.branch_address || r.company_address}</small>
          <small>
            Tel: {r.branch_phone || r.company_phone}
            {r.ssm && ` · No. SSM: ${r.ssm}`}
          </small>
        </header>

        <div className="doc-body">
          <h1>{pajak ? "Resit Tebus Surat Pajak" : "Resit Belian Emas"}</h1>

          <div className="doc-boxes">
            <div className="box">
              <span>No. resit</span>
              <b className="mono">{r.number}</b>
            </div>
            <div className="box">
              <span>Tarikh & masa</span>
              <b>
                {dateOf(r.created_at)} · {timeOf(r.created_at)}
              </b>
            </div>
            <div className="box">
              <span>Diuruskan oleh</span>
              <b>{r.staff}</b>
            </div>
          </div>

          <div className="box doc-customer">
            <div>
              <span>Nama pelanggan</span>
              <b>{r.customer}</b>
            </div>
            <div>
              <span>No. IC</span>
              <b className="mono">{r.ic_no}</b>
            </div>
            <div>
              <span>Telefon</span>
              <b className="mono">{r.phone}</b>
            </div>
            <div>
              <span>Alamat</span>
              <b>{r.address || "—"}</b>
            </div>
            <div>
              <span>Agent</span>
              <b>{r.agent ?? "—"}</b>
            </div>
            <div>
              <span>Cawangan</span>
              <b>{r.branch}</b>
            </div>
            {r.note && (
              <div className="wide">
                <span>Lokasi urusan / catatan</span>
                <b>{r.note}</b>
              </div>
            )}
          </div>

          <h2>Butiran barangan</h2>
          <table className="doc-items">
            <thead>
              <tr>
                <th>No.</th>
                <th>Jenis</th>
                <th className="r">Berat (g)</th>
                <th className="r">Harga segram</th>
                <th className="r">Jumlah</th>
              </tr>
            </thead>
            <tbody>
              {r.items.map((it, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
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

          <div className="doc-money">
            <dl className="box">
              <dt>Jumlah berat</dt>
              <dd>{grams(weight)}</dd>
              <dt>Nilai barang</dt>
              <dd>{rm(r.value_sen)}</dd>
              {pajak && (
                <>
                  <dt>Institusi · pinjaman</dt>
                  <dd>
                    {r.institution} · {rm(r.loan_sen)}
                  </dd>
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
                    {r.bank_name} <span className="mono">{r.bank_account}</span>
                  </dd>
                </>
              )}
            </dl>
            <div className="doc-total">
              <span>Baki dibayar kepada pelanggan</span>
              <b>{rm(r.paid_sen)}</b>
            </div>
          </div>

          <h2>Rekod bukti</h2>
          <div className="doc-proof">
            <figure>
              {shot(r.item_key, "item")}
              <figcaption>Gambar barang</figcaption>
            </figure>
            <figure>
              {shot(r.ic_key, "ic")}
              <figcaption>Gambar IC</figcaption>
            </figure>
            <figure className="doc-video">
              <span className="doc-still">
                {shot(r.still_key, "still")}
                <i>
                  <Icon name="video" size={16} />
                </i>
                <em>Video direkod · simpanan HQ</em>
              </span>
              <figcaption>Video akuan</figcaption>
            </figure>
          </div>

          <div className="doc-sign">
            <div>
              <b>{r.staff}</b>
              <small>Pegawai yang menguruskan</small>
            </div>
            <div>
              <b>{r.customer}</b>
              <small>Pelanggan</small>
            </div>
          </div>
          <p className="doc-note">
            Pelanggan telah membuat akuan pemilikan barang secara rakaman video dan bersetuju dengan butiran di atas. Dokumen ini dijana oleh sistem dan sah tanpa tandatangan basah.
          </p>
        </div>

        <footer className="doc-foot">
          Terima kasih kerana berurusan dengan <b>{r.company}</b> · {r.branch}
        </footer>
      </article>
    </div>
  );
}
