import { useQuery } from '@tanstack/react-query';
import {
  Award,
  Bell,
  Bot,
  Calculator,
  ChevronRight,
  Compass,
  Cpu,
  GraduationCap,
  Layers,
  LogOut,
  Map,
  Search,
  Settings,
  SlidersHorizontal,
  TrendingUp,
  UserCircle,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { notificationsRepository } from '@/services/notificationsRepository';
import { studentQueryKeys, studentRepository } from '@/services/studentRepository';
import { useAppStore } from '@/store/appStore';
import { roleNames, useAuthStore } from '@/store/authStore';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  Skeleton,
  useToast,
} from '@/ui';
import './student.css';
import './student-shared.css';

interface ServiceItem {
  id: string;
  label: string;
  description: string;
  href: string;
  Icon: LucideIcon;
  badge?: string;
  badgeAlert?: boolean;
}

interface ServiceCategory {
  id: string;
  title: string;
  items: ServiceItem[];
}

function MoreSkeleton() {
  return (
    <div className="student-workspace student-skeleton-stack" aria-busy="true">
      <Skeleton variant="line" />
      <Skeleton variant="block" />
      <div className="student-skeleton-grid">
        <Skeleton variant="block" />
        <Skeleton variant="block" />
      </div>
    </div>
  );
}

export function MorePage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user, logout, isBusy } = useAuthStore();
  const storeUnread = useAppStore((state) => state.unreadNotificationsCount);
  const hasSyncedUnread = useAppStore((state) => state.hasSyncedUnreadCount);
  const setUnreadCount = useAppStore((state) => state.setUnreadCount);

  const [searchQuery, setSearchQuery] = useState('');
  const [logoutOpen, setLogoutOpen] = useState(false);

  const profileQuery = useQuery({
    queryKey: studentQueryKeys.profile,
    queryFn: ({ signal }) => studentRepository.getProfileDetails(signal),
    retry: false,
  });

  const achievementsQuery = useQuery({
    queryKey: studentQueryKeys.achievements,
    queryFn: ({ signal }) => studentRepository.getAchievements(signal),
    retry: false,
  });

  const notificationsQuery = useQuery({
    queryKey: ['student', 'more-notifications'] as const,
    queryFn: () => notificationsRepository.listNotifications({ page: 1, limit: 50 }),
    retry: false,
  });

  useEffect(() => {
    if (notificationsQuery.data === undefined || hasSyncedUnread) return;
    setUnreadCount(notificationsQuery.data.unreadCount);
  }, [hasSyncedUnread, notificationsQuery.data, setUnreadCount]);

  const unread = hasSyncedUnread
    ? storeUnread
    : (notificationsQuery.data?.unreadCount ?? storeUnread);
  const unlockedCount = (achievementsQuery.data?.achievements ?? []).filter(
    (item) => item.progressPercent >= 100,
  ).length;
  const activeCode = profileQuery.data?.activeAccessCode?.code ?? null;

  const categories = useMemo<ServiceCategory[]>(
    () => [
      {
        id: 'learning',
        title: 'Траектория и обучение',
        items: [
          {
            id: 'roadmap',
            label: 'Маршрут ГУАП',
            description: 'Этапы подготовки и цели поступления',
            href: '/student/roadmap',
            Icon: Map,
          },
          {
            id: 'diagnostics',
            label: 'Диагностика',
            description: 'Адаптивный тест склонностей',
            href: '/student/diagnostics',
            Icon: Compass,
          },
          {
            id: 'trials',
            label: 'Профпробы',
            description: 'Онлайн-профпробы и кейсы кафедр',
            href: '/student/trials',
            Icon: Cpu,
          },
          {
            id: 'skills',
            label: 'Профиль навыков',
            description: 'Hard и Soft компетенции школьника',
            href: '/student/skills',
            Icon: Layers,
          },
          {
            id: 'navi',
            label: 'Нави · Консультант',
            description: 'Персональный разбор поступления в СПО',
            href: '/student/navi',
            Icon: Bot,
          },
        ],
      },
      {
        id: 'admission',
        title: 'Поступление в колледж',
        items: [
          {
            id: 'specialties',
            label: 'Специальности СПО ГУАП',
            description: 'Программы Колледжа ГУАП и бюджетные места',
            href: '/student/specialties',
            Icon: GraduationCap,
          },
          {
            id: 'calculator',
            label: 'Калькулятор аттестата',
            description: 'Шансы на бюджет и контракт по среднему баллу',
            href: '/student/calculator',
            Icon: Calculator,
          },
          {
            id: 'matching',
            label: 'Подбор по интересам',
            description: 'Рейтинг специальностей СПО ГУАП',
            href: '/student/matching',
            Icon: SlidersHorizontal,
          },
          {
            id: 'admission-analytics',
            label: 'Аналитика приёма',
            description: 'Динамика проходных баллов аттестата',
            href: '/student/admission-analytics',
            Icon: TrendingUp,
          },
        ],
      },
      {
        id: 'personal',
        title: 'Личное и настройки',
        items: [
          {
            id: 'profile',
            label: 'Профиль и код',
            description: 'Личные данные, аттестат и код родителя',
            href: '/student/profile',
            Icon: UserCircle,
            badge: activeCode ?? undefined,
          },
          {
            id: 'achievements',
            label: 'Достижения',
            description: 'Открытые награды и прогресс траектории',
            href: '/student/achievements',
            Icon: Award,
            badge: unlockedCount > 0 ? String(unlockedCount) : undefined,
          },
          {
            id: 'notifications',
            label: 'Уведомления',
            description: 'Проверка профпроб и сроки приёма',
            href: '/student/notifications',
            Icon: Bell,
            badge: unread > 0 ? String(unread) : undefined,
            badgeAlert: unread > 0,
          },
          {
            id: 'settings',
            label: 'Настройки',
            description: 'Тема оформления и каналы уведомлений',
            href: '/student/settings',
            Icon: Settings,
          },
        ],
      },
    ],
    [activeCode, unlockedCount, unread],
  );

  const filteredCategories = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return categories;
    return categories
      .map((category) => ({
        ...category,
        items: category.items.filter(
          (item) =>
            item.label.toLowerCase().includes(query) ||
            item.description.toLowerCase().includes(query) ||
            category.title.toLowerCase().includes(query),
        ),
      }))
      .filter((category) => category.items.length > 0);
  }, [categories, searchQuery]);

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

  if (profileQuery.isPending || achievementsQuery.isPending || notificationsQuery.isPending) {
    return <MoreSkeleton />;
  }

  if (profileQuery.isError || achievementsQuery.isError || notificationsQuery.isError) {
    return (
      <div className="student-workspace">
        <Card>
          <ErrorState
            title="Не удалось загрузить каталог сервисов"
            description="Проверьте подключение и попробуйте снова"
            onRetry={() => {
              void profileQuery.refetch();
              void achievementsQuery.refetch();
              void notificationsQuery.refetch();
            }}
          />
        </Card>
      </div>
    );
  }

  const displayName = profileQuery.data?.user.fullName ?? user?.fullName ?? 'Школьник';
  const displayEmail = profileQuery.data?.user.email ?? user?.email ?? '';
  const avatarSrc = profileQuery.data?.user.avatarUrl || user?.avatarUrl;
  const roleLabel = roleNames.STUDENT;

  return (
    <div className="student-workspace student-shared-page">
      <header className="student-page-head">
        <div>
          <h1>Все сервисы</h1>
          <p className="student-page-subtitle">Каталог возможностей Колледжа СПО ГУАП</p>
        </div>
      </header>

      <Link to="/student/profile" className="student-more-profile" aria-label="Открыть профиль">
        <div className="student-more-profile-left">
          <Avatar name={displayName} src={avatarSrc} size="lg" />
          <div className="student-more-profile-copy">
            <strong>{displayName}</strong>
            {displayEmail && <span>{displayEmail}</span>}
            <div className="student-more-profile-badges">
              <Badge tone="brand">{roleLabel}</Badge>
              {activeCode && (
                <Badge tone="success">
                  <span className="student-tabular">Код {activeCode}</span>
                </Badge>
              )}
            </div>
          </div>
        </div>
        <ChevronRight
          size={20}
          strokeWidth={1.75}
          className="student-more-profile-chevron"
          aria-hidden="true"
        />
      </Link>

      <div className="student-more-search">
        <Input
          type="search"
          label="Поиск сервисов"
          placeholder="Поиск сервисов и разделов"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          leadingIcon={<Search size={16} strokeWidth={1.75} />}
        />
      </div>

      {filteredCategories.length === 0 ? (
        <Card>
          <EmptyState
            title="Разделы не найдены"
            description="Попробуйте другой запрос — например, «аттестат», «профпробы» или «навыки»"
            action={
              <Button variant="secondary" onClick={() => setSearchQuery('')}>
                Сбросить поиск
              </Button>
            }
          />
        </Card>
      ) : (
        filteredCategories.map((category) => (
          <section
            key={category.id}
            className="student-section"
            aria-labelledby={`student-services-${category.id}`}
          >
            <div className="student-section-head">
              <h2 id={`student-services-${category.id}`}>{category.title}</h2>
            </div>

            <div className="student-services-grid">
              {category.items.map(({ id, label, description, href, Icon, badge, badgeAlert }) => (
                <Link key={id} to={href} className="student-service-card">
                  <span className="student-quick-icon" aria-hidden="true">
                    <Icon size={20} strokeWidth={1.75} />
                  </span>
                  <span className="student-service-copy">
                    <strong>{label}</strong>
                    <span>{description}</span>
                  </span>
                  <span className="student-service-trailing">
                    {badge && (
                      <span
                        className={`student-count-pill ${badgeAlert ? 'student-count-pill--alert' : ''}`}
                      >
                        {badge}
                      </span>
                    )}
                    <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ))
      )}

      <footer className="student-more-footer">
        <Button variant="danger" disabled={isBusy} onClick={() => setLogoutOpen(true)}>
          <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>Выйти из аккаунта</span>
        </Button>
      </footer>

      <Modal
        open={logoutOpen}
        onClose={() => {
          if (!isBusy) setLogoutOpen(false);
        }}
        title="Выйти из аккаунта"
        footer={
          <div className="student-modal-footer-actions">
            <Button variant="secondary" disabled={isBusy} onClick={() => setLogoutOpen(false)}>
              Отмена
            </Button>
            <Button variant="danger" disabled={isBusy} onClick={() => void handleConfirmLogout()}>
              {isBusy ? 'Выход…' : 'Выйти'}
            </Button>
          </div>
        }
      >
        <p className="student-modal-copy">
          Сессия на этом устройстве будет завершена. Вы сможете снова войти в кабинет школьника в
          любой момент.
        </p>
      </Modal>
    </div>
  );
}
