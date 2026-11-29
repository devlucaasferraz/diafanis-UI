import { IoArrowForwardOutline, IoMailOutline } from 'react-icons/io5';
import { BrandButton } from '@/features/ui/brand-button';
import { placeholderEmail } from '@/features/landing/LandingContact';
import { Reveal } from './Reveal';

export function AboutContact({ reduced }: { reduced: boolean }) {
  return (
    <section id="contato" className="about-contact about-section" aria-labelledby="about-contact-title">
      <Reveal reduced={reduced} className="about-contact-inner">
        <div className="about-contact-copy">
          <h2 id="about-contact-title">
            Queremos ouvir
            <br />o seu escritório.
          </h2>
        </div>
        <div className="about-contact-action">
          <p>
            Cada escritório tem seu ritmo. Conte como funciona o seu.
          </p>
          <div className="about-contact-buttons">
            <BrandButton asChild surface="glass" className="about-contact-cta">
              <a href="/#contato">
                <span>Conversar com a equipe</span>
                <IoArrowForwardOutline size={18} aria-hidden="true" focusable="false" />
              </a>
            </BrandButton>
            <a className="about-contact-email" href={`mailto:${placeholderEmail}`}>
              <IoMailOutline size={18} aria-hidden="true" focusable="false" />
              <span>{placeholderEmail}</span>
            </a>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
