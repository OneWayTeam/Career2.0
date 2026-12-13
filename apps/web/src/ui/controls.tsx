import { ChevronDown, Eye, EyeOff } from 'lucide-react';
import {
  type ButtonHTMLAttributes,
  type ComponentPropsWithRef,
  type ReactNode,
  useId,
  useState,
} from 'react';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'quiet' | 'danger';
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

type SelectProps = ComponentPropsWithRef<'select'> & { label: string };

export function Select({ label, id, className, ...props }: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;

  return (
    <div className={className ? `ui-field ${className}` : 'ui-field'}>
      <label htmlFor={selectId}>{label}</label>
      <div className="ui-select">
        <select {...props} id={selectId} />
        <ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" />
      </div>
    </div>
  );
}

type InputProps = ComponentPropsWithRef<'input'> & {
  label: string;
  hint?: string;
  error?: string;
  leadingIcon?: ReactNode;
  trailingAction?: ReactNode;
  labelAction?: ReactNode;
};

export function Input({
  label,
  hint,
  error,
  id,
  leadingIcon,
  trailingAction,
  labelAction,
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const describedBy = [
    props['aria-describedby'],
    hint && `${inputId}-hint`,
    error && `${inputId}-error`,
  ]
    .filter(Boolean)
    .join(' ');

  const control = (
    <input
      {...props}
      id={inputId}
      aria-invalid={error ? true : props['aria-invalid']}
      aria-describedby={describedBy || undefined}
    />
  );

  const hasAdornment = Boolean(leadingIcon || trailingAction);

  return (
    <div className="ui-field">
      {labelAction ? (
        <div className="ui-field-head">
          <label htmlFor={inputId}>{label}</label>
          {labelAction}
        </div>
      ) : (
        <label htmlFor={inputId}>{label}</label>
      )}
      {hasAdornment ? (
        <div
          className="ui-input-wrap"
          data-has-leading={leadingIcon ? 'true' : undefined}
          data-has-trailing={trailingAction ? 'true' : undefined}
        >
          {leadingIcon && (
            <span className="ui-input-leading" aria-hidden="true">
              {leadingIcon}
            </span>
          )}
          {control}
          {trailingAction && <div className="ui-input-trailing">{trailingAction}</div>}
        </div>
      ) : (
        control
      )}
      {hint && <p id={`${inputId}-hint`}>{hint}</p>}
      {error && (
        <p id={`${inputId}-error`} className="ui-field-error">
          {error}
        </p>
      )}
    </div>
  );
}

export function PasswordInput({
  label,
  hint,
  error,
  id,
  leadingIcon,
  labelAction,
  ...props
}: Omit<InputProps, 'type' | 'trailingAction'>) {
  const [visible, setVisible] = useState(false);

  return (
    <Input
      {...props}
      id={id}
      label={label}
      hint={hint}
      error={error}
      leadingIcon={leadingIcon}
      labelAction={labelAction}
      type={visible ? 'text' : 'password'}
      trailingAction={
        <Button
          variant="quiet"
          iconOnly
          aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'}
          aria-pressed={visible}
          onClick={() => setVisible((prev) => !prev)}
        >
          {visible ? (
            <EyeOff size={18} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Eye size={18} strokeWidth={1.75} aria-hidden="true" />
          )}
        </Button>
      }
    />
  );
}

export function Switch({
  label,
  description,
  checked,
  onChange,
  disabled = false,
  id,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
}) {
  const generatedId = useId();
  const switchId = id ?? generatedId;
  const labelId = `${switchId}-label`;
  const descId = description ? `${switchId}-desc` : undefined;

  return (
    <div className="ui-switch-row">
      <div className="ui-switch-copy">
        <span id={labelId} className="ui-switch-label">
          {label}
        </span>
        {description && (
          <span id={descId} className="ui-switch-description">
            {description}
          </span>
        )}
      </div>
      <button
        id={switchId}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-describedby={descId}
        disabled={disabled}
        className="ui-switch"
        onClick={() => onChange(!checked)}
      >
        <span className="ui-switch-thumb" aria-hidden="true" />
      </button>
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
