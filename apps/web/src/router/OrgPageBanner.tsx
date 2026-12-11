import type { ReactNode } from 'react';

const BANNERS = {
  org: '/assets/roles/org-aerospace-banner.jpg',
  trials: '/assets/roles/org-trials-banner.jpg',
  analytics: '/assets/roles/org-analytics-banner.jpg',
} as const;

interface OrgPageBannerProps {
  art: keyof typeof BANNERS;
  kicker: string;
  title: string;
  description: string;
  actions?: ReactNode;
}

/**
 * Cohesive 2D Aerospace Editorial section header banner for all Organization
 * workspace pages (Staff, Courses, Reviews, Groups, Admissions, Analytics).
 */
export function OrgPageBanner({ art, kicker, title, description, actions }: OrgPageBannerProps) {
  return (
    <header className="org-page-banner">
      <img
        className="org-page-banner-bg"
        src={BANNERS[art]}
        alt=""
        decoding="async"
        loading="eager"
        aria-hidden="true"
      />
      <div className="org-page-banner-scrim" aria-hidden="true" />
      <div className="org-page-banner-copy">
        <span className="org-page-banner-kicker">{kicker}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {actions && <div className="org-page-banner-actions">{actions}</div>}
    </header>
  );
}
