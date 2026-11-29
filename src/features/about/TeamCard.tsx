import { useState, type CSSProperties, type PointerEvent } from 'react';
import type { TeamMember } from './team';
import { Reveal } from './Reveal';

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0]?.[0]?.toUpperCase() ?? '';
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function Portrait({ member }: { member: TeamMember }) {
  const [failed, setFailed] = useState(false);
  const initials = getInitials(member.name);

  return (
    <div className="about-portrait">
      {member.photo && !failed ? (
        <img
          src={member.photo}
          alt={`Retrato de ${member.name}`}
          loading="lazy"
          width="360"
          height="360"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="about-portrait-placeholder">
          <span aria-hidden="true">{initials}</span>
        </div>
      )}
    </div>
  );
}

export function TeamCard({
  member,
  index,
  selected,
  dimmed,
  reduced,
  onSelect,
}: {
  member: TeamMember;
  index: number;
  selected: boolean;
  dimmed: boolean;
  reduced: boolean;
  onSelect: () => void;
}) {
  const [spot, setSpot] = useState({ x: 32, y: 24 });

  const handlePointerMove = (event: PointerEvent<HTMLElement>) => {
    if (reduced) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100));
    setSpot({ x, y });
  };

  return (
    <Reveal reduced={reduced} delay={index * 0.08} className="about-member-slot">
      <article
        className={`about-member${selected ? ' is-selected' : ''}${dimmed ? ' is-dimmed' : ''}`}
        style={{ '--mx': `${spot.x}%`, '--my': `${spot.y}%` } as CSSProperties}
        onPointerMove={handlePointerMove}
        onClick={onSelect}
      >
        <Portrait member={member} />
        <h3>{member.name}</h3>
        <p className="about-member-role">{member.role}</p>
        <p className="about-member-qualification">{member.qualification}</p>
        {member.bio && <p className="about-member-bio">{member.bio}</p>}
      </article>
    </Reveal>
  );
}

