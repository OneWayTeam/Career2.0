import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ThemeProvider } from '@/theme/ThemeProvider';
import {
  Badge,
  Button,
  Card,
  Drawer,
  EmptyState,
  ErrorState,
  FilterChips,
  Input,
  Modal,
  ProgressBar,
  SegmentedTabs,
  Skeleton,
  StatTile,
  ToastProvider,
  useToast,
  type ToastTone,
} from '@/ui';
import '@/ui/styles.css';

const toasts = {
  info: 'Расписание обновлено',
  success: 'Заявка сохранена',
  warning: 'Проверьте сроки приёма',
  error: 'Не удалось сохранить заявку',
} satisfies Record<ToastTone, string>;

function Fixture() {
  const { showToast } = useToast();
  const [dialog, setDialog] = useState<'modal' | 'drawer' | null>(null);
  const [modalOverDrawer, setModalOverDrawer] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [tab, setTab] = useState('budget');
  const [retry, setRetry] = useState(false);

  const longContent = (
    <>
      {Array.from({ length: 60 }, (_, index) => (
        <p key={index}>Документы для поступления, раздел {index + 1}</p>
      ))}
    </>
  );

  function showAll() {
    showToast({ tone: 'info', message: toasts.info });
    showToast({ tone: 'success', message: toasts.success });
    showToast({ tone: 'warning', message: toasts.warning });
    showToast({ tone: 'error', message: toasts.error });
  }

  return (
    <main>
      <Card data-testid="card">
        <Button onClick={showAll}>Показать уведомления</Button>
        <Button onClick={() => setDialog('modal')}>Открыть модальное окно</Button>
        <Button onClick={() => setDialog('drawer')}>Открыть боковую панель</Button>
        <Badge tone="success">Сохранено</Badge>
        <Input label="Почта" type="email" hint="Адрес для связи" error="Введите адрес" />
        <FilterChips
          label="База поступления"
          options={[
            { value: '9', label: '9 классов' },
            { value: '11', label: '11 классов' },
          ]}
          value={selected}
          onChange={setSelected}
        />
        <SegmentedTabs
          label="Форма оплаты"
          tabs={[
            { value: 'budget', label: 'Бюджет', content: 'Бюджетные места' },
            { value: 'unavailable', label: 'Архив', content: 'Архив', disabled: true },
            { value: 'contract', label: 'Договор', content: 'Платное обучение' },
          ]}
          value={tab}
          onChange={setTab}
        />
        <ProgressBar label="Готовность заявки" value={50} />
        <StatTile label="Средний балл" value="4,25" detail="По оценкам в аттестате" />
        <Skeleton variant="block" />
        <EmptyState
          title="Заявок пока нет"
          description="Здесь появятся данные о поданных заявках"
        />
        {retry ? (
          <p>Проверяем данные</p>
        ) : (
          <ErrorState
            title="Данные недоступны"
            description="Проверьте подключение"
            onRetry={() => setRetry(true)}
          />
        )}
      </Card>

      <Modal
        title="Поступление"
        open={dialog === 'modal' || modalOverDrawer}
        onClose={() => (modalOverDrawer ? setModalOverDrawer(false) : setDialog(null))}
        footer={
          <Button variant="secondary" onClick={showAll}>
            Проверить уведомления
          </Button>
        }
      >
        {longContent}
      </Modal>
      <Drawer title="Документы" open={dialog === 'drawer'} onClose={() => setDialog(null)}>
        <Button onClick={() => setModalOverDrawer(true)}>Открыть окно поверх панели</Button>
        {longContent}
      </Drawer>
    </main>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing fixture root');
createRoot(root).render(
  <StrictMode>
    <ThemeProvider>
      <ToastProvider>
        <Fixture />
      </ToastProvider>
    </ThemeProvider>
  </StrictMode>,
);
