import type { OrgSubRole } from '@career-nav/shared-types';

interface AerospaceBannerArtProps {
  variant: 'parent' | 'org' | 'admin';
  subRole?: OrgSubRole | null;
}

const BANNER_IMAGES = {
  parent: '/assets/roles/parent-aerospace-banner.jpg',
  org: '/assets/roles/org-aerospace-banner.jpg',
  admin: '/assets/roles/admin-aerospace-banner.jpg',
} as const;

/**
 * Bespoke 2D editorial aerospace banner backdrop for role command headers.
 * Uses generated flat 2D aerospace blueprint artwork paired with a smooth
 * left-to-right readability scrim so foreground typography maintains >10:1 contrast.
 */
export function AerospaceBannerArt({ variant, subRole }: AerospaceBannerArtProps) {
  return (
    <div
      className="aero-banner-art"
      data-variant={variant}
      data-subrole={subRole ?? undefined}
      aria-hidden="true"
    >
      <img
        className="aero-banner-img"
        src={BANNER_IMAGES[variant]}
        alt=""
        decoding="async"
        loading="eager"
      />
      <div className="aero-banner-scrim" />
    </div>
  );
}
