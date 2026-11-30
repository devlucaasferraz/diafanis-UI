import * as React from 'react';
import { useSidebar } from './SidebarContext';
import { ShellNavigation } from './ShellNavigation';
export function AppSidebar() {
  const { mode } = useSidebar();
  const [revealed, setRevealed] = React.useState(false);
  const aside = React.useRef<HTMLElement>(null);
  React.useEffect(() => setRevealed(false), [mode]);
  const hidden = mode === 'autohide' && !revealed;
  return (
    <>
      {mode === 'autohide' && (
        <button
          className="prisma-reveal"
          aria-label="Revelar barra lateral"
          onMouseEnter={() => setRevealed(true)}
          onFocus={() => setRevealed(true)}
          onClick={() => setRevealed(true)}
        />
      )}
      <aside
        ref={aside}
        className="prisma-sidebar"
        data-mode={mode}
        data-revealed={revealed}
        {...(hidden ? { inert: '' } : {})}
        onMouseEnter={() => setRevealed(true)}
        onMouseLeave={() => {
          if (!aside.current?.contains(document.activeElement))
            setRevealed(false);
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget))
            setRevealed(false);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setRevealed(false);
            document
              .querySelector<HTMLButtonElement>('[data-sidebar-toggle]')
              ?.focus();
          }
        }}
      >
        <ShellNavigation
          compact={mode === 'compact'}
          onNavigate={() => setRevealed(false)}
        />
      </aside>
    </>
  );
}
