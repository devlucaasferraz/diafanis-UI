import { pillars } from './content';
import { Reveal } from './Reveal';

export function AboutPillars({ reduced }: { reduced: boolean }) {
  return (
    <section id="pilares" className="about-pillars-section about-section" aria-labelledby="pillars-title">
      <Reveal reduced={reduced} className="about-section-head">
        <h2 id="pillars-title">Nossos pilares.</h2>
        <p>As três bases que sustentam o Diafanís.</p>
      </Reveal>

      <Reveal reduced={reduced}>
        <ul className="about-pillars" aria-label="Pilares do Diafanís">
          {pillars.map(pillar => (
            <li className="about-pillar" key={pillar.title}>
              <div className="about-pillar-visual" aria-hidden="true">
                <img src={pillar.artwork} alt="" loading="lazy" width="460" height="700" />
              </div>
              <div className="about-pillar-copy">
                <h3>{pillar.title}</h3>
                <p>{pillar.description}</p>
              </div>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}
