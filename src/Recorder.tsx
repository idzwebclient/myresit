/*! © Trulab Production. Developed by Trulab Studio Division. */
import { useEffect, useRef, useState } from "react";
import { Frame, useCamera, useSize } from "./Camera";
import { Icon } from "./icons";

const MAX_SECONDS = 90;
const TYPES = ["video/mp4", "video/webm;codecs=vp9,opus", "video/webm"];
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export default function Recorder({ script, onDone, onClose }: { script: string; onDone: (video: Blob, still: Blob) => void; onClose: () => void }) {
  const { video, stream, error } = useCamera("user", true);
  const stage = useSize<HTMLDivElement>();
  const recorder = useRef<MediaRecorder | null>(null);
  const still = useRef<Promise<Blob> | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [recording, setRecording] = useState(false);
  const [clip, setClip] = useState<{ blob: Blob; url: string } | null>(null);

  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);

  useEffect(() => {
    if (recording && seconds === 2) still.current = snap();
    if (seconds >= MAX_SECONDS) stop();
  }, [seconds]);

  function snap() {
    const v = video.current!;
    const scale = Math.min(1, 960 / Math.max(v.videoWidth, v.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(v.videoWidth * scale);
    canvas.height = Math.round(v.videoHeight * scale);
    canvas.getContext("2d")!.drawImage(v, 0, 0, canvas.width, canvas.height);
    return new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Gagal ambil gambar video"))), "image/jpeg", 0.85));
  }

  function start() {
    const chunks: Blob[] = [];
    const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream!, { mimeType, videoBitsPerSecond: 1_200_000 });
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: rec.mimeType.split(";")[0] });
      setClip({ blob, url: URL.createObjectURL(blob) });
    };
    rec.start(1000);
    recorder.current = rec;
    still.current = null;
    setSeconds(0);
    setRecording(true);
  }

  function stop() {
    still.current ??= snap();
    if (recorder.current?.state === "recording") recorder.current.stop();
    setRecording(false);
  }

  function again() {
    if (clip) URL.revokeObjectURL(clip.url);
    setClip(null);
    setSeconds(0);
  }

  return (
    <div className="cam" role="dialog" aria-modal="true" aria-label="Video akuan">
      <header className="cam-top">
        <button type="button" className="cam-icon" onClick={onClose} aria-label="Tutup">
          <Icon name="close" />
        </button>
        <b>Video akuan</b>
        <span className={recording ? "rec on" : "rec"}>{recording ? clock(seconds) : `Maks ${clock(MAX_SECONDS)}`}</span>
      </header>

      <div className="cam-stage" ref={stage.ref}>
        {clip ? (
          <video className="cam-shot" src={clip.url} controls playsInline />
        ) : (
          <>
            <video ref={video} className="mirror" autoPlay playsInline muted />
            {stage.width > 0 && <Frame shot="face" width={stage.width} height={stage.height} />}
            {error ? <p className="cam-hint">{error}</p> : <div className="script">{script}</div>}
          </>
        )}
      </div>

      <footer className="cam-bar">
        {clip ? (
          <>
            <button type="button" className="btn ghost dark" onClick={again}>
              Rakam semula
            </button>
            <button type="button" className="btn gold" onClick={async () => onDone(clip.blob, await still.current!)}>
              <Icon name="check" size={18} /> Guna video
            </button>
          </>
        ) : (
          <>
            <span className="cam-spacer" />
            <button type="button" className={recording ? "shutter stop" : "shutter record"} onClick={recording ? stop : start} disabled={!stream} aria-label={recording ? "Henti rakam" : "Mula rakam"} />
            <span className="cam-spacer" />
          </>
        )}
      </footer>
    </div>
  );
}
