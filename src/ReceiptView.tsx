/*! © Trulab Production. Developed by Trulab Studio Division. */
import type { ReceiptDetail } from "./api";
import { useSize } from "./Camera";
import { dateOf, grams, rmSen, timeOf } from "./format";
import { Icon } from "./icons";

type Media = "item" | "ic" | "still" | "logo";

const PAGE_W = 794;
const PAGE_H = 1123;
const METAL = { emas: "Emas", perak: "Perak" };

export const publicLink = (r: ReceiptDetail) => `${location.origin}/r/${r.token}`;

const waNumber = (phone: string) => `6${phone.replace(/\D/g, "")}`;

export function waLink(r: ReceiptDetail, to: "customer" | "agent") {
  const total = grams(r.gold_g + r.silver_g);
  const text =
    to === "customer"
      ? `Assalamualaikum ${r.customer},\nTerima kasih kerana berurusan dengan ${r.company} (${r.branch}).\n\nNo. resit: ${r.number}\nJumlah dibayar: ${rmSen(r.paid_sen)}\n\nResit penuh: ${publicLink(r)}${r.customer_agent ? `\n\nKalau anda nak tengok harga emas semasa untuk jual ke ${r.company}, log masuk di ${location.origin} dengan no. telefon anda. Kata laluan asal: 6 digit akhir No. IC anda. Anda perlu tukar kata laluan semasa log masuk kali pertama.` : ""}`
      : `Hai ${r.agent},\nCustomer anda ${r.customer} (${r.phone}) telah berurusan di ${r.branch}.\n\nNo. resit: ${r.number}\nBerat: ${total}\n\nResit penuh: ${publicLink(r)}`;
  return `https://wa.me/${waNumber(to === "customer" ? r.phone : r.agent_phone!)}?text=${encodeURIComponent(text)}`;
}

export default function ReceiptView({ r, media }: { r: ReceiptDetail; media: (kind: Media) => string | null }) {
  const page = useSize<HTMLDivElement>();
  const scale = page.width ? Math.min(1, page.width / PAGE_W) : 1;
  const pajak = r.kind === "pajak";
  const weight = r.items.reduce((a, it) => a + it.weight_g, 0);
  const method = r.cash_sen && r.transfer_sen ? "Tunai dan bank transfer" : r.transfer_sen ? "Bank transfer" : "Tunai";
  const shot = (key: string | null, kind: Media, label: string) =>
    key ? <img src={media(kind)!} alt={label} /> : <span className="doc-missing">Tiada gambar</span>;

  return (
    <div className="a4-wrap" ref={page.ref} style={{ height: PAGE_H * scale }}>
      <article className="doc" style={{ transform: `scale(${scale})` }}>
        {r.void_at && (
          <div className="doc-void" role="note">
            <b>BATAL</b>
            <small>
              {dateOf(r.void_at)} {timeOf(r.void_at)}
              {r.void_by && ` · ${r.void_by}`}
            </small>
            <small>{r.void_reason}</small>
          </div>
        )}
        <header className="doc-top">
          <div className="doc-brand">
            {r.logo_key ? <img src={media("logo")!} alt={r.company} /> : <span className="mark"><Icon name="gem" size={26} /></span>}
            <div>
              <b>{r.company}</b>
              <small>{r.branch_address || r.company_address}</small>
              <small>
                Tel {r.branch_phone || r.company_phone}
                {r.ssm && ` · SSM ${r.ssm}`}
              </small>
            </div>
          </div>
          <div className="doc-id">
            <small>{pajak ? "Resit tebus surat pajak" : "Resit belian"}</small>
            <b className="mono">{r.number}</b>
          </div>
        </header>

        <dl className="doc-meta">
          <div>
            <dt>Tarikh</dt>
            <dd>{dateOf(r.created_at)}</dd>
          </div>
          <div>
            <dt>Masa</dt>
            <dd>{timeOf(r.created_at)}</dd>
          </div>
          <div>
            <dt>Cawangan</dt>
            <dd>{r.branch}</dd>
          </div>
          <div>
            <dt>Diuruskan oleh</dt>
            <dd>
              {r.staff}
              {r.staff_code && <span className="mono"> ({r.staff_code})</span>}
            </dd>
          </div>
        </dl>

        <section className="doc-party">
          <h3>Pelanggan</h3>
          <dl>
            <div>
              <dt>Nama</dt>
              <dd>{r.customer}</dd>
            </div>
            <div>
              <dt>No. IC</dt>
              <dd className="mono">{r.ic_no}</dd>
            </div>
            <div>
              <dt>Telefon</dt>
              <dd className="mono">{r.phone}</dd>
            </div>
            <div>
              <dt>Alamat</dt>
              <dd>{r.address || "—"}</dd>
            </div>
            <div>
              <dt>Agent</dt>
              <dd>{r.agent ?? "—"}</dd>
            </div>
            <div>
              <dt>Catatan</dt>
              <dd>{r.note || "—"}</dd>
            </div>
          </dl>
        </section>

        <table className="doc-items">
          <thead>
            <tr>
              <th>Barang</th>
              <th className="r">Berat</th>
              {!pajak && <th className="r">Jumlah</th>}
            </tr>
          </thead>
          <tbody>
            {r.items.map((it, i) => (
              <tr key={i}>
                <td>
                  <span className="doc-n">{i + 1}</span>
                  {METAL[it.metal]} {it.purity}
                </td>
                <td className="r">{grams(it.weight_g)}</td>
                {!pajak && <td className="r">{rmSen(it.amount_sen)}</td>}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>Jumlah berat</td>
              <td className="r">{grams(weight)}</td>
              {!pajak && <td className="r">{rmSen(r.value_sen)}</td>}
            </tr>
          </tfoot>
        </table>

        <section className="doc-pay">
          <dl className="doc-info">
            <dt>Kaedah bayaran</dt>
            <dd>{method}</dd>
            {r.transfer_sen > 0 && (
              <>
                <dt>Akaun bank</dt>
                <dd>
                  {r.bank_name} · <span className="mono">{r.bank_account}</span>
                  <br />
                  {r.bank_holder}
                </dd>
              </>
            )}
            {pajak && (
              <>
                <dt>Surat pajak</dt>
                <dd>{r.institution}</dd>
              </>
            )}
          </dl>
          <dl className="doc-sum">
            {pajak ? (
              <>
                <dt>Nilai tebus</dt>
                <dd>{rmSen(r.redeem_sen)}</dd>
                <dt>Jumlah keseluruhan</dt>
                <dd>{rmSen(r.value_sen)}</dd>
              </>
            ) : (
              <>
                <dt>Jumlah harga</dt>
                <dd>{rmSen(r.value_sen)}</dd>
              </>
            )}
            {r.cash_sen > 0 && r.transfer_sen > 0 && (
              <>
                <dt>Tunai</dt>
                <dd>{rmSen(r.cash_sen)}</dd>
                <dt>Bank transfer</dt>
                <dd>{rmSen(r.transfer_sen)}</dd>
              </>
            )}
            <div className="doc-due">
              <span>Dibayar kepada customer</span>
              <b>{rmSen(r.paid_sen)}</b>
            </div>
          </dl>
        </section>

        <section className="doc-proof">
          <h3>Rekod bukti</h3>
          <div>
            <figure>
              {shot(r.item_key, "item", "Gambar barang")}
              <figcaption>Gambar barang</figcaption>
            </figure>
            <figure>
              {shot(r.ic_key, "ic", "Gambar IC")}
              <figcaption>Gambar IC</figcaption>
            </figure>
            <figure>
              <span className="doc-still">
                {shot(r.still_key, "still", "Video akuan")}
                <i>
                  <Icon name="video" size={12} /> Video direkod
                </i>
              </span>
              <figcaption>Video akuan</figcaption>
            </figure>
          </div>
        </section>

        <footer className="doc-end">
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
          <p>Pelanggan telah membuat akuan pemilikan barang melalui rakaman video dan bersetuju dengan butiran di atas. Resit ini dijana oleh sistem dan sah tanpa tandatangan basah.</p>
        </footer>
      </article>
    </div>
  );
}
