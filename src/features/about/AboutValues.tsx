import { useState } from 'react';
import { values } from './content';
import { Reveal } from './Reveal';

export function AboutValues({ reduced }: { reduced: boolean }) {
  const [activeValueIndex, setActiveValueIndex] = useState(0);
  const activeValue = values[activeValueIndex];
  return (
    <section id="valores" className="about-values about-section" aria-labelledby="values-title">
      <Reveal reduced={reduced} className="about-section-head">
        <h2 id="values-title">Nossos valores.</h2>
      </Reveal>

      <div className="about-values-stage">
        <div className="about-values-selector" role="tablist" aria-label="Escolha um valor">
          {values.map(({ id, icon: Icon, title }, index) => {
            const selected = index === activeValueIndex;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                id={`value-tab-${id}`}
                aria-selected={selected}
                aria-controls={`value-panel-${id}`}
                className={`about-value-tab${selected ? ' is-active' : ''}`}
                onClick={() => setActiveValueIndex(index)}
                onMouseEnter={() => setActiveValueIndex(index)}
              >
                <span className="about-value-tab-icon" aria-hidden="true">
                  <Icon size={24} focusable="false" />
                </span>
                <span className="about-value-tab-label">{title}</span>
              </button>
            );
          })}
        </div>

        <div
          key={activeValue.id}
          role="tabpanel"
          id={`value-panel-${activeValue.id}`}
          aria-labelledby={`value-tab-${activeValue.id}`}
          className="about-value-panel"
        >
          <p>{activeValue.description}</p>
        </div>
      </div>
    </section>
  );
}
