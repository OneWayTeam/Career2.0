import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  ChevronRight,
  FileBarChart2,
  LogOut,
  Settings,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DemoRolePicker } from '@/router/AuthPages';
import { notificationsRepository } from '@/services/notificationsRepository';
import {
  type ParentChildSummary,
  parentDemoData,
  parentRepository,
} from '@/services/parentRepository';
import { queryClient } from '@/services/queryClient';
import { useAppStore } from '@/store/appStore';
import { isDemoMode, useAuthStore } from '@/store/authStore';
import { Avatar, Badge, Button, Modal, Skeleton, useToast } from '@/ui';
import { LinkChildModal } from './LinkChildModal';
import './parent.css';

function getDemoMoreSummary(): { childrenCount: number; pendingConsentsCount: number } {
  const children = parentDemoData.getChildren();
  const pendingConsentsCount = children.reduce(
    (sum, child) => sum + parentDemoData.getOverview(child.studentId).pendingConsentsCount,
    0,
  );
  return {
    childrenCount: children.length,
    pendingConsentsCount,
  };
}

export function ParentMorePage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user, session, logout, isBusy } = useAuthStore();
  const unreadNotificationsCount = useAppStore((state) => state.unreadNotificationsCount);
  const hasSyncedUnreadCount = useAppStore((state) => state.hasSyncedUnreadCount);

  const [linkOpen, setLinkOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);

  const isDemo = session?.source === 'mock';

  useEffect(() => {
    if (hasSyncedUnreadCount || session?.source !== 'api') return;
    const controller = new AbortController();
    void notificationsRepository
      .getUnreadCount(controller.signal)
      .then((count) => {
        if (!controller.signal.aborted) {
          useAppStore.getState().setUnreadCount(count);
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [hasSyncedUnreadCount, session?.source]);

  const summaryQuery = useQuery({
    queryKey: ['parent-more-summary', isDemo],
    queryFn: ({ signal }) =>
      isDemo ? Promise.resolve(getDemoMoreSummary()) : parentRepository.getMoreSummary(signal),
  });

  const childrenCount = summaryQuery.data?.childrenCount ?? 0;
  const pendingConsentsCount = summaryQuery.data?.pendingConsentsCount ?? 0;

  const displayName = user?.fullName ?? 'Родитель';
  const displayEmail = user?.email ?? 'parent@guap.ru';

  function handleChildLinked(linked: ParentChildSummary) {
    useAppStore.getState().setSelectedChild(linked.studentId);
    void queryClient.invalidateQueries({ queryKey: ['parent-children'] });
    void queryClient.invalidateQueries({ queryKey: ['parent-overview'] });
    void queryClient.invalidateQueries({ queryKey: ['parent-more-summary'] });
    void summaryQuery.refetch();
  }

  async function handleConfirmLogout() {
    try {
      await logout();
      setLogoutOpen(false);
      showToast({ tone: 'info', message: 'Вы вышли из аккаунта' });
      navigate('/login', { replace: true });
    } catch {
      showToast({ tone: 'error', message: 'Не удалось завершить сессию. Попробуйте ещё раз' });
    }
  }

  return (
    <div className="parent-workspace parent-more-page">
      <header className="parent-page-head">
        <div>
          <h1>Ещё</h1>
          <p>Отчёты по поступлению, привязанные профили и параметры аккаунта</p>
        </div>
      </header>

      <div className="parent-more-grid">
        <aside className="parent-more-aside">
          <div className="parent-panel parent-profile-card">
            <div className="parent-profile-head">
              <Avatar name={displayName} src={user?.avatarUrl} size="lg" />
              <div className="parent-profile-info">
                <strong>{displayName}</strong>
                <span>{displayEmail}</span>
              </div>
            </div>

            <div className="parent-profile-badges">
              <Badge tone="brand">Родитель</Badge>
              {summaryQuery.isPending ? (
                <Skeleton className="parent-profile-count-skeleton" />
              ) : (
                <span className="parent-profile-count">Привязано профилей: {childrenCount}</span>
              )}
            </div>

            <div className="parent-profile-actions">
              <Button
                variant="secondary"
                className="parent-profile-link-btn"
                onClick={() => setLinkOpen(true)}
              >
                <UserPlus size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Привязать ребёнка</span>
              </Button>
            </div>

            <div className="parent-profile-footer">
              <button
                type="button"
                className="parent-logout-btn"
                onClick={() => setLogoutOpen(true)}
              >
                <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Выйти из аккаунта</span>
              </button>
            </div>
          </div>
        </aside>

        <div className="parent-more-main">
          <section className="parent-menu-group" aria-labelledby="parent-more-admission-heading">
            <h2 id="parent-more-admission-heading">Сопровождение поступления в ГУАП</h2>
            <div className="parent-panel parent-menu-card">
              <ul className="parent-menu-list">
                <li className="parent-menu-item">
                  <Link to="/parent/reports" className="parent-menu-link">
                    <span className="parent-menu-link-icon" data-tone="info" aria-hidden="true">
                      <FileBarChart2 size={19} strokeWidth={1.75} />
                    </span>
                    <span className="parent-menu-link-copy">
                      <strong>Сводные отчёты и рекомендации</strong>
                      <span>Аналитика готовности к СПО, динамика среднего балла и советы</span>
                    </span>
                    <ChevronRight
                      className="parent-menu-link-chevron"
                      size={18}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </Link>
                </li>

                <li className="parent-menu-item">
                  <Link to="/parent" className="parent-menu-link">
                    <span className="parent-menu-link-icon" data-tone="brand" aria-hidden="true">
                      <Users size={19} strokeWidth={1.75} />
                    </span>
                    <span className="parent-menu-link-copy">
                      <strong>Профили детей и привязка по коду</strong>
                      <span>Переключение между детьми и управление подключением</span>
                    </span>
                    <ChevronRight
                      className="parent-menu-link-chevron"
                      size={18}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </Link>
                </li>

                <li className="parent-menu-item">
                  <Link to="/parent/consents" className="parent-menu-link">
                    <span className="parent-menu-link-icon" data-tone="success" aria-hidden="true">
                      <ShieldCheck size={19} strokeWidth={1.75} />
                    </span>
                    <span className="parent-menu-link-copy">
                      <strong>Согласия родителей</strong>
                      <span>
                        Подписание и проверка документов на участие ребёнка в программах ГУАП
                      </span>
                    </span>
                    <span className="parent-menu-link-trailing">
                      {pendingConsentsCount > 0 && (
                        <Badge tone="warning">Ожидают: {pendingConsentsCount}</Badge>
                      )}
                      <ChevronRight
                        className="parent-menu-link-chevron"
                        size={18}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                </li>
              </ul>
            </div>
          </section>

          <section className="parent-menu-group" aria-labelledby="parent-more-account-heading">
            <h2 id="parent-more-account-heading">Параметры аккаунта</h2>
            <div className="parent-panel parent-menu-card">
              <ul className="parent-menu-list">
                <li className="parent-menu-item">
                  <Link to="/parent/notifications" className="parent-menu-link">
                    <span className="parent-menu-link-icon" data-tone="warning" aria-hidden="true">
                      <Bell size={19} strokeWidth={1.75} />
                    </span>
                    <span className="parent-menu-link-copy">
                      <strong>Уведомления</strong>
                      <span>Оповещения о маршруте, профпробах и сроках приёмной кампании</span>
                    </span>
                    <span className="parent-menu-link-trailing">
                      {unreadNotificationsCount > 0 && (
                        <span
                          className="parent-quick-badge"
                          aria-label={`Непрочитанных уведомлений: ${unreadNotificationsCount}`}
                        >
                          {unreadNotificationsCount}
                        </span>
                      )}
                      <ChevronRight
                        className="parent-menu-link-chevron"
                        size={18}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                </li>

                <li className="parent-menu-item">
                  <Link to="/parent/settings" className="parent-menu-link">
                    <span className="parent-menu-link-icon" data-tone="neutral" aria-hidden="true">
                      <Settings size={19} strokeWidth={1.75} />
                    </span>
                    <span className="parent-menu-link-copy">
                      <strong>Настройки</strong>
                      <span>Тема оформления, каналы доставки уведомлений и профиль</span>
                    </span>
                    <ChevronRight
                      className="parent-menu-link-chevron"
                      size={18}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              </ul>
            </div>
          </section>

          {isDemoMode && (
            <div className="parent-panel parent-section-panel">
              <div className="parent-section-head">
                <h2>Демо-режим</h2>
              </div>
              <p className="parent-diagnostics-summary">
                Переключитесь на другой кабинет для просмотра сценариев платформы.
              </p>
              <DemoRolePicker />
            </div>
          )}
        </div>
      </div>

      <Modal
        open={logoutOpen}
        onClose={() => {
          if (!isBusy) setLogoutOpen(false);
        }}
        title="Выход из аккаунта"
      >
        <div className="parent-modal-form">
          <p className="parent-modal-hint">
            Текущая сессия в кабинете родителя будет завершена. Вы сможете снова войти в аккаунт в
            любой момент.
          </p>
          <div className="parent-modal-actions">
            <Button variant="secondary" disabled={isBusy} onClick={() => setLogoutOpen(false)}>
              Отмена
            </Button>
            <Button variant="danger" disabled={isBusy} onClick={() => void handleConfirmLogout()}>
              {isBusy ? 'Выход…' : 'Выйти из аккаунта'}
            </Button>
          </div>
        </div>
      </Modal>

      <LinkChildModal
        open={linkOpen}
        demo={isDemo}
        onClose={() => setLinkOpen(false)}
        onLinked={handleChildLinked}
      />
    </div>
  );
}
