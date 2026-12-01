import * as React from 'react';
export type SidebarMode = 'fixed' | 'compact' | 'autohide';
const modes: SidebarMode[] = ['fixed', 'compact', 'autohide'];
export const sidebarModeLabels = {
  fixed: 'Fixa',
  compact: 'Somente ícones',
  autohide: 'Ocultar automaticamente',
};
interface SidebarContextValue {
  mode: SidebarMode;
  cycleMode: () => void;
}
const SidebarContext = React.createContext<SidebarContextValue | undefined>(
  undefined,
);
export function SidebarProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = React.useState<SidebarMode>(() => {
    try {
      const saved = localStorage.getItem('diafanis_sidebar_mode');
      return modes.includes(saved as SidebarMode)
        ? (saved as SidebarMode)
        : localStorage.getItem('diafanis_sidebar_collapsed') === 'true'
          ? 'compact'
          : 'fixed';
    } catch {
      return 'fixed';
    }
  });
  const cycleMode = React.useCallback(
    () =>
      setMode(
        (previous) => modes[(modes.indexOf(previous) + 1) % modes.length],
      ),
    [],
  );
  React.useEffect(() => {
    try {
      localStorage.setItem('diafanis_sidebar_mode', mode);
    } catch {
      /* UI preferences are optional. */
    }
  }, [mode]);
  return (
    <SidebarContext.Provider value={{ mode, cycleMode }}>
      {children}
    </SidebarContext.Provider>
  );
}
export function useSidebar() {
  const context = React.useContext(SidebarContext);
  if (!context)
    throw new Error('useSidebar must be used within a SidebarProvider');
  return context;
}
