import { motion } from '@career-nav/design-tokens';
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Button } from './controls';
import type { StatusTone } from './display';

export type ToastTone = StatusTone;
interface ToastOptions {
  message: string;
  tone?: ToastTone;
}

interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (options: ToastOptions) => number;
  dismissToast: (id: number) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);
const icons = { info: Info, success: CircleCheck, warning: TriangleAlert, error: CircleAlert };

function ToastItem({ toast, dismissToast }: { toast: Toast; dismissToast: (id: number) => void }) {
  const { id, tone, message } = toast;
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const remaining = useRef<number>(motion.toastDurationMs);
  const Icon = icons[tone];

  useEffect(() => {
    if (tone === 'error' || hovered || focused) return;
    const start = performance.now();
    const timeout = window.setTimeout(() => dismissToast(id), remaining.current);
    return () => {
      window.clearTimeout(timeout);
      remaining.current = Math.max(0, remaining.current - (performance.now() - start));
    };
  }, [dismissToast, focused, hovered, id, tone]);

  return (
    <li
      className="ui-toast"
      data-tone={tone}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <Icon className="ui-toast-icon" size={20} strokeWidth={1.75} aria-hidden="true" />
      <p>{message}</p>
      <Button
        variant="quiet"
        iconOnly
        aria-label={`Закрыть уведомление: ${message}`}
        onClick={() => dismissToast(id)}
      >
        <X size={20} strokeWidth={1.75} aria-hidden="true" />
      </Button>
    </li>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [viewport] = useState(() => document.createElement('div'));
  const nextId = useRef(0);

  const showToast = useCallback(({ message, tone = 'info' }: ToastOptions) => {
    const toast = { id: ++nextId.current, message, tone };
    setToasts((current) => [...current, toast]);
    return toast.id;
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const api = useMemo(() => ({ showToast, dismissToast }), [showToast, dismissToast]);

  useLayoutEffect(() => {
    function placeViewport() {
      // A native modal makes everything outside it inert and sits above all z-index layers.
      const focusedDialog = document.activeElement?.closest('dialog:modal');
      const dialog = focusedDialog ?? [...document.querySelectorAll('dialog:modal')].at(-1);
      const target = dialog ?? document.body;
      if (viewport.parentElement !== target) target.append(viewport);
    }

    placeViewport();
    const observer = new MutationObserver(placeViewport);
    observer.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ['open'],
      childList: true,
    });
    return () => {
      observer.disconnect();
      viewport.remove();
    };
  }, [viewport]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {createPortal(
        <>
          <div
            className="ui-visually-hidden"
            role="status"
            aria-atomic="false"
            aria-relevant="additions"
          >
            {toasts
              .filter(({ tone }) => tone !== 'error')
              .map(({ id, message }) => (
                <div key={id}>{message}</div>
              ))}
          </div>
          <div
            className="ui-visually-hidden"
            role="alert"
            aria-atomic="false"
            aria-relevant="additions"
          >
            {toasts
              .filter(({ tone }) => tone === 'error')
              .map(({ id, message }) => (
                <div key={id}>{message}</div>
              ))}
          </div>
          {toasts.length > 0 && (
            <ol className="ui-toast-stack" aria-label="Уведомления">
              {toasts.map((toast) => (
                <ToastItem key={toast.id} toast={toast} dismissToast={dismissToast} />
              ))}
            </ol>
          )}
        </>,
        viewport,
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const toast = useContext(ToastContext);
  if (!toast) throw new Error('useToast requires ToastProvider');
  return toast;
}
