import { Bell, ChevronDown, LogOut, Monitor, Moon, Settings, Sun } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '@/theme/ThemeProvider';
import { Avatar } from './display';

type ThemeMode = 'light' | 'dark' | 'system';

const THEME_OPTIONS: readonly { mode: ThemeMode; label: string; Icon: typeof Sun }[] = [
  { mode: 'light', label: 'Светлая тема', Icon: Sun },
  { mode: 'dark', label: 'Тёмная тема', Icon: Moon },
  { mode: 'system', label: 'Системная тема', Icon: Monitor },
];

function formatCompactName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] ?? 'Профиль';
  const secondInitial = parts[1]?.[0];
  return secondInitial ? `${parts[0]} ${secondInitial}.` : (parts[0] ?? 'Профиль');
}

export interface AerospaceAccountMenuProps {
  fullName: string;
  email?: string | null;
  avatarUrl?: string | null;
  roleCaption: string;
  settingsHref: string;
  settingsLabel?: string;
  notificationsHref?: string;
  unreadCount?: number;
  isBusy?: boolean;
  onLogout: () => void;
}

/**
 * Student-identical compact profile trigger & popover menu for Parent, Organization,
 * and Platform Admin headers so every role shares the exact same topbar chrome.
 */
export function AerospaceAccountMenu({
  fullName,
  email,
  avatarUrl,
  roleCaption,
  settingsHref,
  settingsLabel = 'Настройки',
  notificationsHref,
  unreadCount = 0,
  isBusy = false,
  onLogout,
}: AerospaceAccountMenuProps) {
  const { mode, setMode } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutsideClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const displayName = fullName.trim() || 'Пользователь';
  const compactName = formatCompactName(displayName);

  return (
    <div className="aero-profile-menu" ref={menuRef}>
      <button
        type="button"
        className="aero-profile-trigger"
        aria-label={`Меню аккаунта: ${displayName}`}
        title={displayName}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((prev) => !prev)}
      >
        <span className="aero-profile-avatar-wrap" aria-hidden="true">
          <Avatar name={displayName} src={avatarUrl ?? undefined} size="sm" />
        </span>
        <span className="aero-profile-meta" aria-hidden="true">
          <span className="aero-profile-name">{compactName}</span>
          <span className="aero-profile-caption">{roleCaption}</span>
        </span>
        <ChevronDown
          size={16}
          strokeWidth={1.75}
          className="aero-profile-chevron"
          aria-hidden="true"
        />
      </button>

      {menuOpen && (
        <div className="aero-popover" role="menu" aria-label="Меню аккаунта">
          <div className="aero-popover-head">
            <span className="aero-profile-avatar-wrap" aria-hidden="true">
              <Avatar name={displayName} src={avatarUrl ?? undefined} size="sm" />
            </span>
            <div className="aero-popover-identity">
              <strong>{displayName}</strong>
              {email ? <span>{email}</span> : <span>{roleCaption}</span>}
            </div>
          </div>

          <Link
            to={settingsHref}
            role="menuitem"
            aria-label={settingsLabel}
            className="aero-popover-item"
            onClick={() => setMenuOpen(false)}
          >
            <Settings size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>{settingsLabel}</span>
          </Link>

          {notificationsHref && (
            <Link
              to={notificationsHref}
              role="menuitem"
              className="aero-popover-item"
              onClick={() => setMenuOpen(false)}
            >
              <Bell size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Уведомления</span>
              {unreadCount > 0 && <span className="aero-popover-item-badge">{unreadCount}</span>}
            </Link>
          )}

          <div className="aero-popover-divider" role="separator" />

          <div className="aero-theme-row">
            <span className="aero-theme-label">Тема</span>
            <div className="aero-theme-segmented" role="group" aria-label="Выбор темы">
              {THEME_OPTIONS.map(({ mode: itemMode, label, Icon }) => (
                <button
                  key={itemMode}
                  type="button"
                  className="aero-theme-btn"
                  aria-label={label}
                  aria-pressed={mode === itemMode}
                  title={label}
                  onClick={() => setMode(itemMode)}
                >
                  <Icon size={14} strokeWidth={1.8} aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>

          <div className="aero-popover-divider" role="separator" />

          <button
            type="button"
            role="menuitem"
            aria-label="Выйти"
            disabled={isBusy}
            className="aero-popover-item aero-popover-item--danger"
            onClick={() => {
              setMenuOpen(false);
              onLogout();
            }}
          >
            <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Выйти</span>
          </button>
        </div>
      )}
    </div>
  );
}
