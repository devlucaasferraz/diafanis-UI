import { useEffect } from 'react';
import { LandingHeader } from '@/features/landing/LandingHeader';
import { LandingFooter } from '@/features/landing/LandingFooter';
import { useReducedMotionPreference } from './hooks/useReducedMotionPreference';
import { AboutHero } from './AboutHero';
import { AboutPillars } from './AboutPillars';
import { AboutValues } from './AboutValues';
import { AboutTeam } from './AboutTeam';
import { AboutContact } from './AboutContact';
import '../landing/landing.css';
import './about.css';

export function AboutPage() {
  const reduced = useReducedMotionPreference();

  useEffect(() => {
    const title = document.title;
    document.title = 'Sobre nós — Diafanís';
    return () => {
      document.title = title;
    };
  }, []);

  return (
    <div className="diafanis-landing">
      <a className="landing-skip" href="#about-content">
        Ir para o conteúdo
      </a>
      <LandingHeader current="/sobre-nos" />
      <main id="about-content" className="about-page">
        <AboutHero reduced={reduced} />
        <AboutPillars reduced={reduced} />
        <AboutValues reduced={reduced} />
        <AboutTeam reduced={reduced} />
        <AboutContact reduced={reduced} />
      </main>
      <LandingFooter />
    </div>
  );
}
