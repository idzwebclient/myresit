/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useEffect, useRef, useState } from "react";
import { Icon } from "./icons";
import { draw, encode, PHOTO_EDGE } from "./image";

export type Shot = "face" | "ic" | "item" | "slip" | "bill";

const GUIDE: Record<Shot, { facing: "user" | "environment"; hint: string; title: string }> = {
  face: { facing: "user", hint: "Letakkan muka di dalam bujur", title: "Gambar muka" },
  ic: { facing: "environment", hint: "Letakkan IC tepat di dalam kotak", title: "Gambar IC" },
  item: { facing: "environment", hint: "Letakkan barang di tengah kotak", title: "Gambar barang" },
  slip: { facing: "environment", hint: "Letakkan slip atau skrin transfer di dalam kotak", title: "Bukti bank transfer" },
  bill: { facing: "environment", hint: "Letakkan resit minyak, tol atau bil di dalam kotak", title: "Resit kos" },
};

type Box = { x: number; y: number; w: number; h: number };

export function guideBox(shot: Shot, width: number, height: number): Box {
  if (shot === "ic") {
    const w = Math.min(width * 0.88, 520);
    const h = w / 1.586;
    return { x: (width - w) / 2, y: (height - h) / 2, w, h };
  }
  if (shot === "face") {
    const w = Math.min(width * 0.64, 300);
    const h = w * 1.3;
    return { x: (width - w) / 2, y: (height - h) / 2 - 20, w, h };
  }
  if (shot === "slip" || shot === "bill") {
    const h = Math.min(height * 0.72, 640);
    const w = Math.min(width * 0.8, h / 1.5);
    return { x: (width - w) / 2, y: (height - h) / 2, w, h };
  }
  const s = Math.min(width * 0.82, height * 0.6, 520);
  return { x: (width - s) / 2, y: (height - s) / 2, w: s, h: s };
}

export function Frame({ shot, width, height }: { shot: Shot; width: number; height: number }) {
  const b = guideBox(shot, width, height);
  const hole =
    shot === "face" ? (
      <ellipse cx={b.x + b.w / 2} cy={b.y + b.h / 2} rx={b.w / 2} ry={b.h / 2} />
    ) : (
      <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={shot === "ic" ? 14 : 18} />
    );
  return (
    <svg className="cam-frame" width={width} height={height} aria-hidden="true">
      <defs>
        <mask id={`hole-${shot}`}>
          <rect width={width} height={height} fill="#fff" />
          <g fill="#000">{hole}</g>
        </mask>
      </defs>
      <rect width={width} height={height} fill="rgb(0 0 0 / 55%)" mask={`url(#hole-${shot})`} />
      <g fill="none" stroke="#e3c25a" strokeWidth="3">
        {hole}
      </g>
      {shot === "ic" && (
        <g fill="none" stroke="rgb(227 194 90 / 55%)" strokeWidth="2">
          <rect x={b.x + b.w * 0.06} y={b.y + b.h * 0.28} width={b.w * 0.26} height={b.h * 0.5} rx="6" />
          <line x1={b.x + b.w * 0.38} x2={b.x + b.w * 0.9} y1={b.y + b.h * 0.42} y2={b.y + b.h * 0.42} />
          <line x1={b.x + b.w * 0.38} x2={b.x + b.w * 0.8} y1={b.y + b.h * 0.56} y2={b.y + b.h * 0.56} />
        </g>
      )}
    </svg>
  );
}

export function useCamera(facing: "user" | "environment", audio = false) {
  const video = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live: MediaStream | null = null;
    let gone = false;
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Kamera tidak disokong pada peranti ini.");
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: audio ? { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24, max: 30 } } : { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } }, audio })
      .then((s) => {
        if (gone) return s.getTracks().forEach((t) => t.stop());
        live = s;
        setStream(s);
      })
      .catch(() => setError("Kamera tidak dapat dibuka. Benarkan akses kamera atau pilih fail."));
    return () => {
      gone = true;
      live?.getTracks().forEach((t) => t.stop());
    };
  }, [facing, audio]);

  useEffect(() => {
    if (video.current && stream && video.current.srcObject !== stream) video.current.srcObject = stream;
  });

  return { video, stream, error };
}

export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const observer = new ResizeObserver(([e]) => setSize({ width: e.contentRect.width, height: e.contentRect.height }));
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return { ref, ...size };
}

function crop(video: HTMLVideoElement, shot: Shot, width: number, height: number): Promise<Blob> {
  const iw = video.videoWidth;
  const ih = video.videoHeight;
  const scale = Math.max(width / iw, height / ih);
  const ox = (width - iw * scale) / 2;
  const oy = (height - ih * scale) / 2;
  const b = guideBox(shot, width, height);
  const pad = shot === "face" ? 0.25 : 0.04;
  const sx = Math.max(0, (b.x - b.w * pad - ox) / scale);
  const sy = Math.max(0, (b.y - b.h * pad - oy) / scale);
  const sw = Math.min(iw - sx, (b.w * (1 + pad * 2)) / scale);
  const sh = Math.min(ih - sy, (b.h * (1 + pad * 2)) / scale);
  return encode(draw(video, sx, sy, sw, sh, PHOTO_EDGE));
}

export default function Camera({ shot, onCapture, onCancel }: { shot: Shot; onCapture: (blob: Blob) => void; onCancel: () => void }) {
  const guide = GUIDE[shot];
  const { video, stream, error } = useCamera(guide.facing);
  const stage = useSize<HTMLDivElement>();
  const [taking, setTaking] = useState(false);

  async function take() {
    setTaking(true);
    onCapture(await crop(video.current!, shot, stage.width, stage.height));
  }

  return (
    <>
      <div className={`cam-inline shot-${shot}`} aria-label={guide.title}>
        <div className="cam-stage" ref={stage.ref}>
          <video ref={video} className={guide.facing === "user" ? "mirror" : ""} autoPlay playsInline muted />
          {stage.width > 0 && <Frame shot={shot} width={stage.width} height={stage.height} />}
          {error && <p className="cam-error">{error}</p>}
        </div>
        <div className="cam-bar">
          <label className="cam-icon" aria-label="Pilih fail dari galeri">
            <Icon name="image" />
            <input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && onCapture(e.target.files[0])} />
          </label>
          <button type="button" className="shutter" onClick={take} disabled={!stream || taking} aria-label="Ambil gambar" />
          <button type="button" className="cam-icon" onClick={onCancel} aria-label="Tutup kamera">
            <Icon name="close" />
          </button>
        </div>
      </div>
      <small className="cam-guide">{guide.hint}</small>
    </>
  );
}
