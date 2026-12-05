import { CircleAlert, Inbox } from 'lucide-react';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { Button } from './controls';

type CardProps = ComponentPropsWithoutRef<'div'> & {
  variant?: 'surface' | 'subtle' | 'goal' | 'assistant' | 'outlined';
};

export function Card({ variant = 'surface', className = '', ...props }: CardProps) {
  return <div {...props} className={`ui-card ${className}`} data-variant={variant} />;
}

export type StatusTone = 'info' | 'success' | 'warning' | 'error';
type BadgeTone = StatusTone | 'neutral' | 'brand' | 'raspberry' | 'revision';

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: BadgeTone }) {
  return (
    <span className="ui-badge" data-tone={tone}>
      <span className="ui-badge-dot" aria-hidden="true" />
      {children}
    </span>
  );
}

export function ProgressBar({
  label,
  value,
  max = 100,
}: {
  label: string;
  value?: number;
  max?: number;
}) {
  return <progress className="ui-progress" aria-label={label} value={value} max={max} />;
}

export function StatTile({
  label,
  value,
  detail,
}: {
  label: string;
  value: ReactNode;
  detail?: string;
}) {
  return (
    <Card>
      <dl className="ui-stat">
        <dt>{label}</dt>
        <dd className="ui-stat-value">{value}</dd>
        {detail && <dd>{detail}</dd>}
      </dl>
    </Card>
  );
}

export function Skeleton({
  variant = 'line',
  className = '',
}: {
  variant?: 'line' | 'block' | 'circle';
  className?: string;
}) {
  return <div className={`ui-skeleton ${className}`} data-variant={variant} aria-hidden="true" />;
}

interface StateProps {
  title: string;
  description: string;
}

export function EmptyState({ title, description, action }: StateProps & { action?: ReactNode }) {
  return (
    <div className="ui-state">
      <Inbox size={24} strokeWidth={1.75} aria-hidden="true" />
      <h2>{title}</h2>
      <p>{description}</p>
      {action}
    </div>
  );
}

export function ErrorState({ title, description, onRetry }: StateProps & { onRetry?: () => void }) {
  return (
    <div className="ui-state" data-tone="error">
      <div role="alert">
        <CircleAlert size={24} strokeWidth={1.75} aria-hidden="true" />
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Повторить
        </Button>
      )}
    </div>
  );
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Г';
  if (parts.length === 1) return (parts[0]?.slice(0, 2) ?? 'Г').toUpperCase();
  return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase();
}

export function Avatar({
  name,
  src,
  size = 'md',
}: {
  name: string;
  src?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className="ui-avatar"
        data-size={size}
      />
    );
  }

  return (
    <span className="ui-avatar" data-size={size} aria-hidden="true">
      {getInitials(name)}
    </span>
  );
}
