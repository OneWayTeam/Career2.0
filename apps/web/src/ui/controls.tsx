import {
  type ButtonHTMLAttributes,
  type ComponentPropsWithRef,
  type ReactNode,
  useId,
} from 'react';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'quiet';
  iconOnly?: boolean;
};

export function Button({
  variant = 'primary',
  iconOnly = false,
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={`ui-button ${className}`}
      data-variant={variant}
      data-icon-only={iconOnly || undefined}
    />
  );
}

type InputProps = ComponentPropsWithRef<'input'> & {
  label: string;
  hint?: string;
  error?: string;
};

export function Input({ label, hint, error, id, ...props }: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const describedBy = [
    props['aria-describedby'],
    hint && `${inputId}-hint`,
    error && `${inputId}-error`,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="ui-field">
      <label htmlFor={inputId}>{label}</label>
      <input
        {...props}
        id={inputId}
        aria-invalid={error ? true : props['aria-invalid']}
        aria-describedby={describedBy || undefined}
      />
      {hint && <p id={`${inputId}-hint`}>{hint}</p>}
      {error && (
        <p id={`${inputId}-error`} className="ui-field-error">
          {error}
        </p>
      )}
    </div>
  );
}

type FilterOption = {
  value: string;
  label: ReactNode;
  disabled?: boolean;
};

export function FilterChips({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly FilterOption[];
  value: readonly string[];
  onChange: (value: string[]) => void;
}) {
  return (
    <div role="group" aria-label={label} className="ui-filter-chips">
      {options.map((option) => {
        const selected = value.includes(option.value);
        return (
          <button
            key={option.value}
            type="button"
            disabled={option.disabled}
            aria-pressed={selected}
            onClick={() =>
              onChange(
                selected ? value.filter((item) => item !== option.value) : [...value, option.value],
              )
            }
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
