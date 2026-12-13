import { ArrowRight, Search, X } from 'lucide-react';
import { type KeyboardEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

export interface AerospaceSearchItem {
  id: string;
  title: string;
  description: string;
  href: string;
  keywords?: string;
  group?: string;
  icon?: ReactNode;
}

interface AerospaceCommandSearchProps {
  items: readonly AerospaceSearchItem[];
  placeholder?: string;
  onOpenChange?: (open: boolean) => void;
}

const EN_TO_RU: Readonly<Record<string, string>> = {
  q: 'й',
  w: 'ц',
  e: 'у',
  r: 'к',
  t: 'е',
  y: 'н',
  u: 'г',
  i: 'ш',
  o: 'щ',
  p: 'з',
  '[': 'х',
  ']': 'ъ',
  a: 'ф',
  s: 'ы',
  d: 'в',
  f: 'а',
  g: 'п',
  h: 'р',
  j: 'о',
  k: 'л',
  l: 'д',
  ';': 'ж',
  "'": 'э',
  z: 'я',
  x: 'ч',
  c: 'с',
  v: 'м',
  b: 'и',
  n: 'т',
  m: 'ь',
  ',': 'б',
  '.': 'ю',
  '`': 'е',
};

const RU_TO_EN: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(EN_TO_RU).map(([en, ru]) => [ru, en]),
);

function convertLayout(input: string, map: Readonly<Record<string, string>>): string {
  let out = '';
  for (const ch of input) {
    out += map[ch] ?? ch;
  }
  return out;
}

function queryVariants(raw: string): string[] {
  const norm = raw.trim().toLowerCase().replace(/ё/g, 'е');
  if (!norm) return [];
  const variants = new Set<string>([norm]);
  const toRu = convertLayout(norm, EN_TO_RU).replace(/ё/g, 'е');
  const toEn = convertLayout(norm, RU_TO_EN);
  if (toRu !== norm) variants.add(toRu);
  if (toEn !== norm) variants.add(toEn);
  return [...variants];
}

/**
 * Inline animated expanding smart search in the header — matches StudentCommandSearch
 * with layout-tolerant fuzzy search, grouped suggestions, and keyboard navigation.
 */
export function AerospaceCommandSearch({
  items,
  placeholder = 'Поиск по разделам…',
  onOpenChange,
}: AerospaceCommandSearchProps) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function setOpenState(next: boolean) {
    setOpen(next);
    onOpenChange?.(next);
  }

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
    function handleOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpenState(false);
      }
    }
    function handleKey(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpenState(false);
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
    const variants = queryVariants(query);
    if (variants.length === 0) return items.slice(0, 7);
    return items
      .filter((item) => {
        const haystack =
          `${item.title} ${item.description} ${item.group ?? ''} ${item.keywords ?? ''}`
            .toLowerCase()
            .replace(/ё/g, 'е');
        return variants.some((v) =>
          v
            .split(/\s+/)
            .filter(Boolean)
            .every((token) => haystack.includes(token)),
        );
      })
      .slice(0, 7);
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  function handleSelect(href: string) {
    setOpenState(false);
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
              setOpenState(true);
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
                setOpenState(false);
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
                {item.icon && (
                  <span className="aero-search-option-icon" aria-hidden="true">
                    {item.icon}
                  </span>
                )}
                <span className="aero-search-option-copy">
                  <span className="aero-search-option-head">
                    <strong>{item.title}</strong>
                    {item.group && <em className="aero-search-option-group">{item.group}</em>}
                  </span>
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
