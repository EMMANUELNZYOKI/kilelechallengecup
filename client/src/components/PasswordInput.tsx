import { Eye, EyeOff } from "lucide-react";
import { useState, type ChangeEvent } from "react";

interface PasswordInputProps {
  label: string;
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  autoComplete?: string;
  id?: string;
  required?: boolean;
  minLength?: number;
  hint?: string;
}

export default function PasswordInput({ label, value, onChange, autoComplete, id, required, minLength, hint }: PasswordInputProps) {
  const inputId = id ?? `password-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  const [visible, setVisible] = useState(false);

  return (
    <label htmlFor={inputId}>
      {label}
      <span className="password-input-wrap">
        <input
          id={inputId}
          type={visible ? "text" : "password"}
          required={required}
          minLength={minLength}
          autoComplete={autoComplete}
          value={value}
          onChange={onChange}
        />
        <button
          type="button"
          className="password-visibility-toggle"
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          title={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
        </button>
      </span>
      {hint && <small>{hint}</small>}
    </label>
  );
}
