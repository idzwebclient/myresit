/*! © Trulab Production. Developed by Trulab Studio Division. */
import { BASIC, FEATURES, type Feature } from "../shared/features";

export default function FeatureSwitches({ value, onChange }: { value: Feature[]; onChange: (next: Feature[]) => void }) {
  return (
    <fieldset className="features">
      <legend>Ciri sistem</legend>
      <p className="features-basic">
        <b>Asas, sentiasa ada:</b> {BASIC.join(", ")}
      </p>
      {FEATURES.map((f) => {
        const on = value.includes(f.key);
        return (
          <label key={f.key} className="feature">
            <span>
              <b>{f.label}</b>
              <small>{f.text}</small>
            </span>
            <input type="checkbox" role="switch" checked={on} onChange={() => onChange(on ? value.filter((k) => k !== f.key) : [...value, f.key])} />
          </label>
        );
      })}
    </fieldset>
  );
}
