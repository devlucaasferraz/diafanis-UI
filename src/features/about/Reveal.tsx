import type { ReactNode } from 'react';
import AnimatedContent from './reactbits/AnimatedContent';

export function Reveal({
  children,
  className,
  intro = false,
  delay = 0,
  reduced,
}: {
  children: ReactNode;
  className?: string;
  intro?: boolean;
  delay?: number;
  reduced: boolean;
}) {
  if (reduced) return <div className={className}>{children}</div>;
  return (
    <AnimatedContent
      className={className}
      distance={intro ? 20 : 26}
      duration={intro ? 0.9 : 0.75}
      delay={delay}
      ease="power3.out"
      trigger={intro ? 'mount' : 'scroll'}
      threshold={0.08}
      once
    >
      {children}
    </AnimatedContent>
  );
}

