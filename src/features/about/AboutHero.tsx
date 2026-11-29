import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { IoArrowDownOutline } from 'react-icons/io5';
import SideRays from './reactbits/SideRays';
import { Reveal } from './Reveal';

gsap.registerPlugin(ScrollTrigger);

export function AboutHero({ reduced }: { reduced: boolean }) {
  const heroRef = useRef<HTMLElement>(null);
  const raysLayerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (reduced || !heroRef.current || !raysLayerRef.current) return;
    const ctx = gsap.context(() => {
      gsap.to(raysLayerRef.current, {
        y: -36,
        scale: 1.05,
        ease: 'none',
        scrollTrigger: {
          trigger: heroRef.current,
          start: 'top top',
          end: 'bottom top',
          scrub: 0.7,
        },
      });
    }, heroRef);
    return () => ctx.revert();
  }, [reduced]);

  return (
    <section id="inicio" ref={heroRef} className="about-hero" aria-labelledby="about-title">
      <div className="about-hero-visual" aria-hidden="true">
        <div ref={raysLayerRef} className="about-hero-rays">
          <SideRays
            origin="top-right"
            rayColor1="#e4effa"
            rayColor2="#4b80b0"
            blend={0.55}
            speed={reduced ? 0 : 0.55}
            intensity={1.75}
            spread={1.35}
            density={4.6}
            sharpness={0.68}
            falloff={1.45}
            glow={0.9}
            dust={0.14}
            followMouse={!reduced}
            mouseInfluence={0.18}
            mouseSpeed={0.35}
            intro={!reduced}
          />
        </div>
      </div>
      <div className="about-hero-veil" aria-hidden="true" />

      <Reveal intro reduced={reduced} className="about-hero-layout">
        <h1 id="about-title">
          Feito para a rotina
          <br />
          de quem advoga.
        </h1>
        <div className="about-hero-aside">
          <p className="about-lead">
            O Diafanís existe para tirar o ruído da gestão. Menos tempo operando ferramentas. Mais foco no escritório e nos clientes.
          </p>
          <a className="about-hero-link" href="#equipe">
            <span>Conheça a equipe</span>
            <IoArrowDownOutline size={18} aria-hidden="true" focusable="false" />
          </a>
        </div>
      </Reveal>
    </section>
  );
}
