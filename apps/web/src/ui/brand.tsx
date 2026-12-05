import type { ReactNode } from 'react';
import campus from '../../../mobile/assets/images/hero-campus.jpg';
import college from '../../../mobile/assets/images/hero-college.jpg';
import diagnostics from '../../../mobile/assets/images/hero-diagnostics.jpg';
import trials from '../../../mobile/assets/images/hero-trials.jpg';
import logo from '../../../mobile/assets/logo.png';

export function BrandLogo({ size = 40, alt = 'ГУАП' }: { size?: number; alt?: string }) {
  return <img className="ui-brand-logo" src={logo} width={size} height={size} alt={alt} />;
}

const heroImages = { campus, college, trials, diagnostics } as const;

export function HeroBanner({
  image,
  title,
  description,
  children,
  heading: Heading = 'h2',
}: {
  image: keyof typeof heroImages;
  title: string;
  description?: string;
  children?: ReactNode;
  heading?: 'h1' | 'h2' | 'h3';
}) {
  return (
    <header className="ui-hero" data-image={image}>
      <img
        src={heroImages[image]}
        alt=""
        width={1372}
        height={764}
        decoding="async"
        loading={image === 'campus' ? 'eager' : 'lazy'}
      />
      <div className="ui-hero-content">
        <Heading>{title}</Heading>
        {description && <p>{description}</p>}
        {children}
      </div>
    </header>
  );
}
