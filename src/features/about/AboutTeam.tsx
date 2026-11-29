import { useState } from 'react';
import { team } from './team';
import { TeamCard } from './TeamCard';
import { Reveal } from './Reveal';

export function AboutTeam({ reduced }: { reduced: boolean }) {
  const [selectedMember, setSelectedMember] = useState<string | null>(null);
  return (
    <section id="equipe" className="about-team about-section" aria-labelledby="team-title">
      <Reveal reduced={reduced} className="about-section-head">
        <h2 id="team-title">Nossa equipe.</h2>
      </Reveal>

      <div className="about-team-grid">
        {team.map((member, index) => (
          <TeamCard
            key={member.name}
            member={member}
            index={index}
            selected={selectedMember === member.name}
            dimmed={selectedMember !== null && selectedMember !== member.name}
            reduced={reduced}
            onSelect={() => setSelectedMember(current => (current === member.name ? null : member.name))}
          />
        ))}
      </div>
    </section>
  );
}
