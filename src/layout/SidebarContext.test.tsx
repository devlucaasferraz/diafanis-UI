import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, cleanup } from '@testing-library/react';
import { SidebarProvider, useSidebar } from './SidebarContext';
function Harness() {
  const { mode, cycleMode } = useSidebar();
  return <button onClick={cycleMode}>{mode}</button>;
}
beforeEach(() => localStorage.clear());
describe('Preferências do shell', () => {
  it('alterna fixa → ícones → autohide → fixa e restaura a preferência', () => {
    const result = render(
      <SidebarProvider>
        <Harness />
      </SidebarProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'fixed' }));
    expect(screen.getByRole('button', { name: 'compact' })).toBeInTheDocument();
    expect(localStorage.getItem('diafanis_sidebar_mode')).toBe('compact');
    result.unmount();
    render(
      <SidebarProvider>
        <Harness />
      </SidebarProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'compact' }));
    fireEvent.click(screen.getByRole('button', { name: 'autohide' }));
    expect(screen.getByRole('button', { name: 'fixed' })).toBeInTheDocument();
  });
  it('migra a preferência antiga de barra recolhida', () => {
    localStorage.setItem('diafanis_sidebar_collapsed', 'true');
    render(
      <SidebarProvider>
        <Harness />
      </SidebarProvider>,
    );
    expect(screen.getByRole('button', { name: 'compact' })).toBeInTheDocument();
  });
  it('continua funcionando com storage indisponível', () => {
    const get = vi
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new Error('blocked');
      });
    const set = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('blocked');
      });
    render(
      <SidebarProvider>
        <Harness />
      </SidebarProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'fixed' }));
    expect(screen.getByRole('button', { name: 'compact' })).toBeInTheDocument();
    cleanup();
    get.mockRestore();
    set.mockRestore();
  });
});
