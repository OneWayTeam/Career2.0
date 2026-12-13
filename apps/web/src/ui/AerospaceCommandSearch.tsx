import { ArrowRight, Search, X } from 'lucide-react';
import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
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

/**
 * Inline animated expanding smart search in the header — matches StudentCommandSearch
 * without modals or hotkey clutter.
 */
export function AerospaceCommandSearch({
  items,
  placeholder = 'Поиск по разделам...',
}: AerospaceCommandSearchProps) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
    function handleOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 6);
    return items
      .filter((item) => {
        const haystack = `${item.title} ${item.description} ${item.keywords ?? ''}`.toLowerCase();
        return haystack.includes(q);
      })
      .slice(0, 6);
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  function handleSelect(href: string) {
    setOpen(false);
    setQuery('');
    navigate(href);
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) =>
        filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0,
      );
    } else if (event.key === 'Enter' && filtered[activeIndex]) {
      event.preventDefault();
      handleSelect(filtered[activeIndex].href);
    }
  }

  return (
    <div className="aero-search" data-open={open ? 'true' : undefined} ref={containerRef}>
      <div className="aero-search-shell">
        <button
          type="button"
          className="aero-search-trigger"
          aria-label="Поиск по разделам"
          aria-expanded={open}
          onClick={() => {
            if (open) {
              inputRef.current?.focus();
            } else {
              setOpen(true);
            }
          }}
        >
          <Search size={17} strokeWidth={1.75} aria-hidden="true" />
        </button>

        <input
          ref={inputRef}
          type="search"
          className="aero-search-input"
          value={query}
          placeholder={placeholder}
          aria-label={placeholder}
          aria-hidden={!open}
          tabIndex={open ? 0 : -1}
          onChange={(event) => setQuery(event.currentTarget.value)}
          onKeyDown={handleInputKeyDown}
        />

        {open && (
          <button
            type="button"
            className="aero-search-clear"
            aria-label="Закрыть поиск"
            onClick={() => {
              if (query) {
                setQuery('');
                inputRef.current?.focus();
              } else {
                setOpen(false);
              }
            }}
          >
            <X size={15} strokeWidth={1.8} aria-hidden="true" />
          </button>
        )}
      </div>

      {open && (
        <div className="aero-search-dropdown" role="listbox" aria-label="Результаты поиска">
          {filtered.length > 0 ? (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={idx === activeIndex}
                className="aero-search-option"
                data-active={idx === activeIndex ? 'true' : undefined}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => handleSelect(item.href)}
              >
                <span className="aero-search-option-copy">
                  <strong>{item.title}</strong>
                  <span>{item.description}</span>
                </span>
                <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
              </button>
            ))
          ) : (
            <div className="aero-search-empty">Ничего не найдено</div>
          )}
        </div>
      )}
    </div>
  );
}
