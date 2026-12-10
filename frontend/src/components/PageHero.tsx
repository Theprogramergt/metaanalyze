import { Body1, Button, Card, Title1 } from '@fluentui/react-components';
import type { ReactNode } from 'react';

interface PageHeroProps {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
  className?: string;
}

export function PageHero({
  eyebrow,
  title,
  description,
  actions,
  className = '',
}: PageHeroProps) {
  return (
    <Card appearance="filled-alternative" className={`hero-card ${className}`}>
      <svg
        className="hero-mesh"
        aria-hidden="true"
        viewBox="0 0 800 400"
        preserveAspectRatio="none"
      >
        <defs>
          <radialGradient id="hero-accent" cx="0%" cy="0%" r="80%">
            <stop offset="0%" stopColor="var(--brand-accent)" stopOpacity="0.55" />
            <stop offset="100%" stopColor="var(--brand-accent)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="hero-primary" cx="100%" cy="100%" r="80%">
            <stop offset="0%" stopColor="var(--brand-primary)" stopOpacity="0.55" />
            <stop offset="100%" stopColor="var(--brand-primary)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="800" height="400" fill="url(#hero-accent)" />
        <rect width="800" height="400" fill="url(#hero-primary)" />
      </svg>
      <span className="eyebrow"><span className="eyebrow-dot" />{eyebrow}</span>
      <Title1 className="hero-title">{title}</Title1>
      <Body1 className="hero-description">{description}</Body1>
      {actions ?? (
        <div className="hero-actions">
          <Button appearance="primary">Review verified findings</Button>
          <Button appearance="secondary">Read the privacy model</Button>
        </div>
      )}
    </Card>
  );
}
