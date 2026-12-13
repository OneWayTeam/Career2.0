import { Check, ChevronDown } from 'lucide-react';
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';

export interface StudioSelectOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

interface StudioSelectProps {
  id?: string;
  label?: string;
  ariaLabel?: string;
  value: string;
  options: readonly StudioSelectOption[];
  disabled?: boolean;
  compact?: boolean;
  className?: string;
  onChange: (value: string) => void;
}

export function StudioSelect({
  id: providedId,
  label,
  ariaLabel,
  value,
  options,
  disabled = false,
  compact = false,
  className = '',
  onChange,
}: StudioSelectProps) {
  const autoId = useId();
  const id = providedId ?? autoId;
  const listboxId = `${id}-listbox`;
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const selectable = options.filter((opt) => !opt.disabled);
  const selected = options.find((opt) => opt.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const currentIdx = Math.max(
      0,
      selectable.findIndex((opt) => opt.value === value),
    );
    setActiveIndex(currentIdx);

    function handleOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleEscape(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open, selectable.length, value]);

  function selectValue(nextValue: string) {
    onChange(nextValue);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    if (
      !open &&
      (event.key === 'ArrowDown' ||
        event.key === 'ArrowUp' ||
        event.key === 'Enter' ||
        event.key === ' ')
    ) {
      event.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (selectable.length ? (prev + 1) % selectable.length : 0));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) =>
        selectable.length ? (prev - 1 + selectable.length) % selectable.length : 0,
      );
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const target = selectable[activeIndex];
      if (target) selectValue(target.value);
    }
  }

  return (
    <div
      className={`studio-select ${compact ? 'studio-select--compact' : ''} ${className}`.trim()}
      data-open={open ? 'true' : undefined}
      ref={containerRef}
    >
      {label && (
        <label
          htmlFor={id}
          className="studio-select-label"
          onClick={(event) => {
            event.preventDefault();
            if (!disabled) {
              triggerRef.current?.focus();
              setOpen((prev) => !prev);
            }
          }}
        >
          {label}
        </label>
      )}

      <select
        id={id}
        className="studio-select-native"
        aria-label={label ? undefined : ariaLabel}
        tabIndex={-1}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.currentTarget.value)}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} disabled={opt.disabled}>
            {opt.label}
          </option>
        ))}
      </select>

      <button
        ref={triggerRef}
        type="button"
        className="studio-select-trigger"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel ? `${ariaLabel}: ${selected?.label ?? ''}` : undefined}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
      >
        <span className="studio-select-value">{selected?.label ?? ''}</span>
        <ChevronDown
          size={16}
          strokeWidth={1.8}
          className="studio-select-chevron"
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id={listboxId}
          role="listbox"
          className="studio-select-menu"
          aria-label={ariaLabel ?? label ?? 'Выбор значения'}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            const selectableIdx = selectable.findIndex((item) => item.value === opt.value);
            const isActive = !opt.disabled && selectableIdx === activeIndex;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                disabled={opt.disabled}
                aria-selected={isSelected}
                data-active={isActive ? 'true' : undefined}
                className="studio-select-option"
                onMouseEnter={() => {
                  if (selectableIdx >= 0) setActiveIndex(selectableIdx);
                }}
                onClick={() => !opt.disabled && selectValue(opt.value)}
              >
                <span className="studio-select-option-copy">
                  <strong>{opt.label}</strong>
                  {opt.description && <span>{opt.description}</span>}
                </span>
                {isSelected && (
                  <Check
                    size={15}
                    strokeWidth={2.2}
                    className="studio-select-check"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
