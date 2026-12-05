import { BookOpen, ClipboardList, GraduationCap, House } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { env } from '@/config/env';
import { Link } from 'react-router-dom';
import { ThemeSelect } from '@/router/ThemeSelect';
import { AppLayout, HeroBanner } from '@/ui';
import './home.css';

const sections = [
  {
    image: 'college',
    title: 'Колледж ГУАП',
    description: 'Специальности СПО и условия поступления после 9-го и 11-го классов',
    icon: GraduationCap,
  },
  {
    image: 'trials',
    title: 'Онлайн-профпробы',
    description: 'Практические задания для знакомства с профессиями',
    icon: BookOpen,
  },
  {
    image: 'diagnostics',
    title: 'Профориентационная диагностика',
    description: 'Интересы и сильные стороны для выбора направления обучения',
    icon: ClipboardList,
  },
] as const;

function subscribeToHash(notify: () => void) {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
}

function getHash() {
  return window.location.hash;
}

export function App() {
  const hash = useSyncExternalStore(subscribeToHash, getHash);

  return (
    <AppLayout
      appName={env.appName}
      navItems={[
        {
          href: '#overview',
          label: 'Обзор',
          icon: <House size={20} strokeWidth={1.75} />,
          current: !hash || hash === '#overview' ? 'location' : undefined,
        },
        ...sections.map(({ image, title, icon: Icon }) => ({
          href: `#${image}`,
          label: title,
          icon: <Icon size={20} strokeWidth={1.75} />,
          current: hash === `#${image}` ? ('location' as const) : undefined,
        })),
      ]}
      actions={<ThemeSelect />}
    >
      <div className="web-home">
        <section id="overview" tabIndex={-1}>
          <HeroBanner
            image="campus"
            heading="h1"
            title="Карьерный навигатор ГУАП"
            description="Поступление в колледж, знакомство с профессиями и выбор учебного направления"
          >
            <Link to="/login" className="web-home-login">
              Войти в кабинет
            </Link>
          </HeroBanner>
        </section>
        <div className="web-home-sections">
          {sections.map(({ image, title, description }) => (
            <section key={image} id={image} tabIndex={-1}>
              <HeroBanner image={image} title={title} description={description} />
            </section>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
