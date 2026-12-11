import type { ReactNode } from 'react';

interface OrgPageBannerProps {
  art?: 'org' | 'trials' | 'analytics';
  kicker: string;
  title: string;
  description: string;
  actions?: ReactNode;
}

/**
 * Clean Student-style editorial page header for Organization inner screens.
 * Keeps the primary action immediately accessible without pushing content below the fold.
 */
export function OrgPageBanner({ kicker, title, description, actions }: OrgPageBannerProps) {
  return (
    <header className="org-page-header">
      <div className="org-page-header-copy">
        <span className="org-page-header-kicker">{kicker}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {actions && <div className="org-page-header-actions">{actions}</div>}
    </header>
  );
}
