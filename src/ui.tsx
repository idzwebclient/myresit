/*! © Trulab Production. Developed by Trulab Studio Division. */
import { createContext, type ReactNode, useCallback, useContext, useEffect, useId, useState } from "react";
import { tidy, upper } from "../shared/text";
import { fileUrl, upload } from "./api";
import Camera, { type Shot } from "./Camera";
import { Icon, type IconName } from "./icons";
import { shrink } from "./image";
import Recorder from "./Recorder";

type FieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  inputMode?: "numeric" | "decimal" | "tel" | "text";
  autoComplete?: string;
  hint?: string;
  caps?: "title" | "upper";
};

export function Field({ label, value, onChange, type = "text", placeholder, inputMode, autoComplete, hint, caps }: FieldProps) {
  return (
    <label className="field">
      <span className="label">{label}</span>
      <input type={type} value={value} placeholder={placeholder} inputMode={inputMode} autoComplete={autoComplete} onChange={(e) => onChange(e.target.value)}
        onBlur={caps && value ? () => onChange((caps === "upper" ? upper : tidy)(value)) : undefined}
      />
      {hint && <small className="hint">{hint}</small>}
    </label>
  );
}

type Option = { value: string | number; label: string };

export function Select({ label, value, onChange, options, placeholder = "Pilih" }: { label: string; value: string; onChange: (value: string) => void; options: Option[]; placeholder?: string }) {
  return (
    <label className="field">
      <span className="label">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

const CAM_OPEN = "cam-open";

function useLive(live?: boolean, onLive?: (on: boolean) => void) {
  const id = useId();
  const [own, setOwn] = useState(false);
  const on = live ?? own;
  useEffect(() => {
    if (!on) return;
    dispatchEvent(new CustomEvent(CAM_OPEN, { detail: id }));
    if (live !== undefined) return;
    const close = (e: Event) => (e as CustomEvent<string>).detail !== id && setOwn(false);
    addEventListener(CAM_OPEN, close);
    return () => removeEventListener(CAM_OPEN, close);
  }, [on]);
  return [on, onLive ?? setOwn] as const;
}

type LiveProps = { live?: boolean; onLive?: (on: boolean) => void };

export function PhotoField({ label, value, onChange, company, shot, self, live, onLive }: { label: string; value: string; onChange: (key: string) => void; company?: number | null; shot: Shot | "logo"; self?: boolean } & LiveProps) {
  const [busy, setBusy] = useState(false);
  const [on, setOn] = useLive(live, onLive);
  const [error, setError] = useState("");

  async function save(file: Blob) {
    setOn(false);
    setBusy(true);
    setError("");
    try {
      const image = await shrink(file, shot === "logo");
      onChange(await upload(image, company, shot === "logo" ? "logo" : self ? "self" : undefined));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const body = (
    <span className="photo-box">
      {value ? (
        <img src={fileUrl(value)} alt={label} />
      ) : (
        <span className="photo-empty">
          <Icon name="camera" size={28} />
          {busy ? "Memuat naik…" : shot === "logo" ? "Pilih logo" : "Buka kamera"}
        </span>
      )}
      {value && (
        <span className="photo-ok">
          <Icon name="check" size={14} /> {shot === "logo" ? "Tukar" : "Ambil semula"}
        </span>
      )}
    </span>
  );

  return (
    <div className={`photo${value ? " filled" : ""}${on && shot !== "logo" ? " live" : ""}`}>
      <span className="label">{label}</span>
      {shot === "logo" ? (
        <label>
          {body}
          <input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && save(e.target.files[0])} />
        </label>
      ) : on && !busy ? (
        <Camera shot={shot} onCapture={save} onCancel={() => setOn(false)} />
      ) : (
        <button type="button" className="photo-btn" onClick={() => setOn(true)} disabled={busy}>
          {body}
        </button>
      )}
      {error && <small className="error">{error}</small>}
    </div>
  );
}

export function VideoField({ label, value, onChange, company, script, live, onLive }: { label: string; value: { video: string; still: string }; onChange: (keys: { video: string; still: string }) => void; company: number; script: string } & LiveProps) {
  const [busy, setBusy] = useState(false);
  const [on, setOn] = useLive(live, onLive);
  const [error, setError] = useState("");

  async function save(video: Blob, still: Blob) {
    setOn(false);
    setBusy(true);
    setError("");
    try {
      const [v, s] = await Promise.all([upload(video, company), upload(still, company)]);
      onChange({ video: v, still: s });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`photo${value.video ? " filled" : ""}${on ? " live" : ""}`}>
      <span className="label">{label}</span>
      {on && !busy ? (
        <Recorder script={script} onDone={save} onCancel={() => setOn(false)} />
      ) : (
        <button type="button" className="photo-btn" onClick={() => setOn(true)} disabled={busy}>
          <span className="photo-box">
            {value.still ? (
              <img src={fileUrl(value.still)} alt={label} />
            ) : (
              <span className="photo-empty">
                <Icon name="video" size={28} />
                {busy ? "Memuat naik video…" : "Rakam video"}
              </span>
            )}
            {value.video && (
              <span className="photo-ok">
                <Icon name="check" size={14} /> Rakam semula
              </span>
            )}
          </span>
        </button>
      )}
      {error && <small className="error">{error}</small>}
    </div>
  );
}

type Step = { title: string; body: ReactNode; ready: boolean };

export function Steps({ steps, onSubmit, submitLabel }: { steps: Step[]; onSubmit: () => Promise<void>; submitLabel: string }) {
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const last = index === steps.length - 1;

  async function next() {
    setError("");
    if (!last) return setIndex(index + 1);
    setBusy(true);
    try {
      await onSubmit();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="steps">
      <ol className="stepper">
        {steps.map((s, i) => (
          <li key={s.title} className={i === index ? "on" : i < index ? "done" : ""}>
            <b>{i < index ? <Icon name="check" size={14} /> : i + 1}</b>
            <span>{s.title}</span>
          </li>
        ))}
      </ol>
      <div className="steps-body">{steps[index].body}</div>
      {error && <p className="alert">{error}</p>}
      <div className="drawer-foot">
        {index > 0 ? (
          <button type="button" className="btn ghost" onClick={() => setIndex(index - 1)}>
            Kembali
          </button>
        ) : (
          <span />
        )}
        <button type="button" className="btn primary" disabled={!steps[index].ready || busy} onClick={next}>
          {busy ? "Menyimpan…" : last ? submitLabel : "Seterusnya"}
          {!last && <Icon name="chevron" size={16} />}
        </button>
      </div>
    </div>
  );
}

export function Drawer({ title, subtitle, onClose, children }: { title: string; subtitle?: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", onKey);
    document.body.classList.add("locked");
    return () => {
      removeEventListener("keydown", onKey);
      document.body.classList.remove("locked");
    };
  }, [onClose]);

  return (
    <div className="drawer" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="drawer-scrim" aria-label="Tutup" onClick={onClose} />
      <div className="drawer-panel">
        <header className="drawer-head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p className="muted">{subtitle}</p>}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Tutup">
            <Icon name="close" />
          </button>
        </header>
        <div className="drawer-body">{children}</div>
      </div>
    </div>
  );
}

export function PageHead({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Empty({ icon, title, text }: { icon: IconName; title: string; text?: string }) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Icon name={icon} size={26} />
      </span>
      <b>{title}</b>
      {text && <p className="muted">{text}</p>}
    </div>
  );
}

export function Avatar({ name, src, size = 36 }: { name: string; src?: string | null; size?: number }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return src ? (
    <img className="avatar" src={fileUrl(src)} alt="" width={size} height={size} style={{ width: size, height: size }} loading="lazy" />
  ) : (
    <span className="avatar" style={{ width: size, height: size }}>
      {initials}
    </span>
  );
}

export function Search({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="search">
      <Icon name="search" size={18} />
      <input type="search" value={value} placeholder={placeholder} aria-label={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="card">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton" />
      ))}
    </div>
  );
}

const ToastContext = createContext<(text: string) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<{ id: number; text: string }[]>([]);
  const push = useCallback((text: string) => {
    const id = Date.now();
    setItems((list) => [...list, { id, text }]);
    setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), 3200);
  }, []);
  return (
    <ToastContext value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className="toast">
            <Icon name="check" size={16} />
            {t.text}
          </div>
        ))}
      </div>
    </ToastContext>
  );
}

export const useToast = () => useContext(ToastContext);
