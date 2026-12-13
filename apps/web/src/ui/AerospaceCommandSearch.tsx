import { ArrowRight, Search, X } from 'lucide-react';
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

export interface AerospaceSearchItem {
  id: string;
  title: string;
  description: string;
  href: string;
  keywords?: string;
}

interface AerospaceCommandSearchProps {
  items: readonly AerospaceSearchItem[];
  placeholder?: string;
}

export function AerospaceCommandSearch({
  items,
  placeholder = 'Поиск по разделам...',
}: AerospaceCommandSearchProps) {
  const navigate = useNavigate();
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = normalizedQuery
    ? items.filter(({ title, description, keywords }) =>
        `${title} ${description} ${keywords ?? ''}`.toLowerCase().includes(normalizedQuery),
      )
    : items;
  const activeItem = filtered[activeIndex];

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();

    function handleOutside(event: PointerEvent) {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) {
        setOpen(false);
      }
    }

    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [open]);

  function close() {
    setOpen(false);
    setQuery('');
    setActiveIndex(-1);
    triggerRef.current?.focus();
  }

  function handleSelect(href: string) {
    close();
    navigate(href);
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (filtered.length === 0) return;
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      const nextIndex =
        activeItem === undefined
          ? direction === 1
            ? 0
            : filtered.length - 1
          : (activeIndex + direction + filtered.length) % filtered.length;
      setActiveIndex(nextIndex);
      return;
    }
    const selected = activeItem ?? filtered[0];
    if (event.key === 'Enter' && selected) {
      event.preventDefault();
      handleSelect(selected.href);
    }
  }

  useEffect(() => {
    activeRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [activeIndex]);

  return (
    <div
      className="aero-search"
      ref={containerRef}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          event.preventDefault();
          close();
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        className="aero-search-trigger"
        aria-label="Поиск по разделам"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => {
          if (open) close();
          else {
            setQuery('');
            setActiveIndex(-1);
            setOpen(true);
          }
        }}
      >
        <Search size={20} strokeWidth={1.75} aria-hidden="true" />
      </button>

      {open && (
        <div className="aero-search-dropdown">
          <div className="aero-search-header">
            <div className="aero-search-field">
              <Search size={18} strokeWidth={1.75} aria-hidden="true" />
              <input
                ref={inputRef}
                type="search"
                role="combobox"
                className="aero-search-input"
                value={query}
                placeholder={placeholder}
                aria-label="Запрос для поиска по разделам"
                aria-autocomplete="list"
                aria-expanded={open}
                aria-controls={listId}
                aria-activedescendant={activeItem ? `${listId}-${activeItem.id}` : undefined}
                onChange={(event) => {
                  setQuery(event.currentTarget.value);
                  setActiveIndex(-1);
                }}
                onKeyDown={handleInputKeyDown}
              />
              <button
                type="button"
                className="aero-search-clear"
                aria-label="Закрыть поиск"
                onClick={close}
              >
                <X size={16} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </div>
          <div
            id={listId}
            className="aero-search-results"
            role="listbox"
            aria-label="Результаты поиска"
          >
            {filtered.map((item, index) => (
              <button
                key={item.id}
                id={`${listId}-${item.id}`}
                ref={index === activeIndex ? activeRef : undefined}
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={index === activeIndex}
                className="aero-search-option"
                onClick={() => handleSelect(item.href)}
              >
                <span className="aero-search-option-copy">
                  <strong>{item.title}</strong>
                  <span>{item.description}</span>
                </span>
                <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
              </button>
            ))}
          </div>
          {filtered.length === 0 && (
            <p className="aero-search-empty" role="status">
              Ничего не найдено
            </p>
          )}
        </div>
      )}
    </div>
  );
}
