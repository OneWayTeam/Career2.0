import { hasPermission } from '@career-nav/domain';
import {
  Bell,
  BookOpen,
  ChartNoAxesColumn,
  ChevronRight,
  ClipboardCheck,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  type LucideIcon,
  PlusCircle,
  Search,
  Settings,
  UserCog,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { Avatar, Badge, Button, Card, EmptyState, Input, Modal, useToast } from '@/ui';
import { subRoleNames } from './roles';
import './org-services.css';

interface OrgServiceItem {
  id: string;
  label: string;
  description: string;
  href: string;
  Icon: LucideIcon;
  badge?: string;
  badgeAlert?: boolean;
  featured?: boolean;
  primaryFeatured?: boolean;
  keywords?: string;
}

interface OrgServiceCategory {
  id: string;
  title: string;
  items: OrgServiceItem[];
}

export function OrgServicesPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user, activeOrgSubRole, logout, isBusy } = useAuthStore();
  const unread = useAppStore((state) => state.unreadNotificationsCount);
  const [searchQuery, setSearchQuery] = useState('');
  const [logoutOpen, setLogoutOpen] = useState(false);

  const canReadCourses = hasPermission('ORGANIZATION', activeOrgSubRole, 'org:read_courses');
  const canManageCourses = hasPermission('ORGANIZATION', activeOrgSubRole, 'org:manage_courses');
  const canReview = hasPermission('ORGANIZATION', activeOrgSubRole, 'org:review_submissions');
  const canReadGroups = hasPermission('ORGANIZATION', activeOrgSubRole, 'org:read_groups');
  const canReadAdmissions = hasPermission('ORGANIZATION', activeOrgSubRole, 'org:read_admissions');
  const canManageStaff = hasPermission('ORGANIZATION', activeOrgSubRole, 'org:manage_staff');
  const canManageSettings = hasPermission('ORGANIZATION', activeOrgSubRole, 'org:manage_settings');

  const categories = useMemo<OrgServiceCategory[]>(() => {
    const learningItems: OrgServiceItem[] = [
      {
        id: 'dashboard',
        label: 'Обзор организации',
        description: 'Сводка показателей, статусы программ и ближайшие задачи',
        href: '/org/dashboard',
        Icon: LayoutDashboard,
        keywords: 'главная дашборд сводка обзор',
      },
    ];

    if (canManageCourses) {
      learningItems.push({
        id: 'new-trial',
        label: 'Создать профпробу',
        description: 'Запустить новую онлайн-профпробу с модулями, уроками и рубриками',
        href: '/org/courses/new',
        Icon: PlusCircle,
        featured: true,
        primaryFeatured: true,
        keywords: 'конструктор редактор новая программа курс создать',
      });
    }

    if (canReadCourses || canManageCourses) {
      learningItems.push({
        id: 'courses',
        label: 'Профпробы и программы',
        description: 'Каталог профпроб организации, черновики и публикация',
        href: '/org/courses',
        Icon: BookOpen,
        featured: !canManageCourses,
        primaryFeatured: !canManageCourses,
        keywords: 'курсы профпробы каталог уроки обучение',
      });
    }

    if (canReview) {
      learningItems.push({
        id: 'reviews',
        label: 'Проверка работ',
        description: 'Очередь ответов школьников, критерии и апелляции',
        href: '/org/reviews',
        Icon: ClipboardCheck,
        featured: true,
        keywords: 'работы задания проверка оценки ревью',
      });
    }

    if (canReadGroups) {
      learningItems.push({
        id: 'groups',
        label: 'Учебные группы',
        description: 'Школьные классы, коды подключения и прогресс участников',
        href: '/org/groups',
        Icon: Users,
        keywords: 'группы классы ученики школьники список',
      });
    }

    const admissionItems: OrgServiceItem[] = [];
    if (canReadAdmissions) {
      admissionItems.push(
        {
          id: 'admissions',
          label: 'Приёмная кампания',
          description: 'Заявки абитуриентов, квоты СПО и проходные баллы',
          href: '/org/admissions',
          Icon: GraduationCap,
          featured: true,
          keywords: 'прием приемная кампания заявки специальности спо квоты',
        },
        {
          id: 'analytics',
          label: 'Аналитика и отчёты',
          description: 'Воронка поступления, активность профпроб и экспорт данных',
          href: '/org/analytics',
          Icon: ChartNoAxesColumn,
          keywords: 'аналитика статистика отчеты воронка метрики',
        },
      );
    }

    const managementItems: OrgServiceItem[] = [];
    if (canManageStaff) {
      managementItems.push({
        id: 'team',
        label: 'Сотрудники и роли',
        description: 'Приглашения методистов, преподавателей и права доступа',
        href: '/org/team',
        Icon: UserCog,
        keywords: 'команда сотрудники персонал роли приглашения методист',
      });
    }

    managementItems.push(
      {
        id: 'notifications',
        label: 'Уведомления',
        description: 'События по проверке работ, заявкам и публикациям',
        href: '/org/notifications',
        Icon: Bell,
        badge: unread > 0 ? String(unread) : undefined,
        badgeAlert: unread > 0,
        keywords: 'уведомления оповещения события колокольчик',
      },
      {
        id: 'settings',
        label: canManageSettings ? 'Настройки организации' : 'Настройки аккаунта',
        description: 'Параметры профиля, безопасность и тема оформления',
        href: canManageSettings ? '/org/settings' : '/org/profile',
        Icon: Settings,
        keywords: 'настройки профиль тема аккаунт организация',
      },
    );

    const groups: OrgServiceCategory[] = [
      { id: 'learning', title: 'Профпробы и обучение', items: learningItems },
    ];
    if (admissionItems.length > 0) {
      groups.push({ id: 'admissions', title: 'Приём и аналитика', items: admissionItems });
    }
    groups.push({ id: 'management', title: 'Команда и настройки', items: managementItems });
    return groups;
  }, [
    canManageCourses,
    canManageSettings,
    canManageStaff,
    canReadAdmissions,
    canReadCourses,
    canReadGroups,
    canReview,
    unread,
  ]);

  const filteredCategories = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return categories;
    return categories
      .map((category) => ({
        ...category,
        items: category.items.filter((item) =>
          `${item.label} ${item.description} ${category.title} ${item.keywords ?? ''}`
            .toLowerCase()
            .includes(query),
        ),
      }))
      .filter((category) => category.items.length > 0);
  }, [categories, searchQuery]);

  const featuredItems = useMemo(
    () =>
      categories
        .flatMap((category) => category.items)
        .filter((item) => item.featured)
        .slice(0, 3),
    [categories],
  );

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

  const displayName = user?.fullName ?? 'Сотрудник организации';
  const displayEmail = user?.email ?? '';
  const roleCaption = activeOrgSubRole ? subRoleNames[activeOrgSubRole] : 'Организация';
  const showFeatured = searchQuery.trim().length === 0 && featuredItems.length > 0;

  return (
    <div className="org-services-page" data-testid="org-services-page">
      <header className="org-services-header">
        <div className="org-services-header-copy">
          <h1>Все сервисы</h1>
          <p className="org-services-subtitle">
            Быстрый доступ ко всем разделам и инструментам кабинета организации
          </p>
        </div>

        <div className="org-services-search">
          <Input
            type="search"
            label="Поиск сервисов"
            placeholder="Поиск по разделам"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            leadingIcon={<Search size={16} strokeWidth={1.5} />}
          />
        </div>
      </header>

      <div className="org-account-strip">
        <Link to="/org/profile" className="org-account-link" aria-label="Открыть настройки профиля">
          <Avatar name={displayName} src={user?.avatarUrl} size="md" />
          <div className="org-account-copy">
            <strong>{displayName}</strong>
            <div className="org-account-meta">
              {displayEmail && <span>{displayEmail}</span>}
              <Badge tone="brand">{roleCaption}</Badge>
            </div>
          </div>
        </Link>

        <div className="org-account-actions">
          <Link to="/org/profile" className="org-account-btn">
            <span>Профиль</span>
            <ChevronRight size={15} strokeWidth={1.5} aria-hidden="true" />
          </Link>
          <button
            type="button"
            className="org-account-btn org-account-btn--danger"
            disabled={isBusy}
            onClick={() => setLogoutOpen(true)}
          >
            <LogOut size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>Выйти</span>
          </button>
        </div>
      </div>

      {showFeatured && (
        <section className="org-services-section" aria-label="Быстрый старт">
          <div className="org-services-featured">
            {featuredItems.map(({ id, label, description, href, Icon, primaryFeatured }) => (
              <Link
                key={id}
                to={href}
                className={`org-featured-tile ${primaryFeatured ? 'org-featured-tile--primary' : ''}`}
              >
                <div className="org-featured-tile-top">
                  <span className="org-tile-icon" aria-hidden="true">
                    <Icon size={18} strokeWidth={1.5} />
                  </span>
                  <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
                </div>
                <div className="org-featured-tile-copy">
                  <strong>{label}</strong>
                  <span>{description}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {filteredCategories.length === 0 ? (
        <Card>
          <EmptyState
            title="Разделы не найдены"
            description="Попробуйте другой запрос — например, «профпробы», «сотрудники» или «аналитика»"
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
            className="org-services-section"
            aria-labelledby={`org-services-${category.id}`}
          >
            <div className="org-services-section-head">
              <h2 id={`org-services-${category.id}`}>{category.title}</h2>
            </div>

            <div className="org-services-tiles">
              {category.items.map(({ id, label, description, href, Icon, badge, badgeAlert }) => (
                <Link key={id} to={href} className="org-service-tile">
                  <span className="org-tile-icon" aria-hidden="true">
                    <Icon size={18} strokeWidth={1.5} />
                  </span>
                  <span className="org-service-copy">
                    <strong>{label}</strong>
                    <span>{description}</span>
                  </span>
                  <span className="org-service-trailing">
                    {badge && (
                      <span
                        className={`org-count-pill ${badgeAlert ? 'org-count-pill--alert' : ''}`}
                      >
                        {badge}
                      </span>
                    )}
                    <ChevronRight size={15} strokeWidth={1.5} aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ))
      )}

      <Modal
        open={logoutOpen}
        onClose={() => {
          if (!isBusy) setLogoutOpen(false);
        }}
        title="Выйти из аккаунта"
        footer={
          <>
            <Button variant="secondary" disabled={isBusy} onClick={() => setLogoutOpen(false)}>
              Отмена
            </Button>
            <Button variant="danger" disabled={isBusy} onClick={() => void handleConfirmLogout()}>
              {isBusy ? 'Выход…' : 'Выйти'}
            </Button>
          </>
        }
      >
        <p>
          Сессия на этом устройстве будет завершена. Вы сможете снова войти в кабинет организации в
          любой момент.
        </p>
      </Modal>
    </div>
  );
}
