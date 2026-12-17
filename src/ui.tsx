/*! © Trulab Production. Developed by Trulab Studio Division. */
import { type ReactNode, useState } from "react";
import { api, fileUrl } from "./api";
import { shrink } from "./image";

type FieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  inputMode?: "numeric" | "tel" | "text";
  autoComplete?: string;
};

export function Field({ label, value, onChange, type = "text", placeholder, inputMode, autoComplete }: FieldProps) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        inputMode={inputMode}
        autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

type Option = { value: string | number; label: string };

export function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: Option[] }) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">— Pilih —</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function PhotoField({ label, value, onChange, company, kind }: { label: string; value: string; onChange: (key: string) => void; company?: number | null; kind?: "logo" }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", await shrink(file, kind === "logo"));
      if (kind) form.append("kind", kind);
      if (company) form.append("company", String(company));
      onChange((await api<{ key: string }>("/files", { form })).key);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <label className="photo">
      <span>{label}</span>
      <div className="photo-box">
        {value ? <img src={fileUrl(value)} alt={label} /> : <em>{busy ? "Memuat naik…" : "Tekan untuk ambil gambar"}</em>}
      </div>
      <input type="file" accept="image/*" capture={kind ? undefined : "environment"} hidden onChange={(e) => pick(e.target.files?.[0])} />
      {error && <small className="error">{error}</small>}
    </label>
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
      <ol className="steps-bar">
        {steps.map((s, i) => (
          <li key={s.title} className={i === index ? "on" : i < index ? "done" : ""}>
            <b>{i + 1}</b>
            {s.title}
          </li>
        ))}
      </ol>
      <div className="steps-body">{steps[index].body}</div>
      {error && <p className="error">{error}</p>}
      <div className="row">
        {index > 0 && (
          <button type="button" className="ghost" onClick={() => setIndex(index - 1)}>
            Kembali
          </button>
        )}
        <button type="button" disabled={!steps[index].ready || busy} onClick={next}>
          {busy ? "Sila tunggu…" : last ? submitLabel : "Seterusnya"}
        </button>
      </div>
    </div>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
      <div className="sheet-card">
        <header>
          <h2>{title}</h2>
          <button type="button" className="ghost" onClick={onClose} aria-label="Tutup">
            ✕
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}
