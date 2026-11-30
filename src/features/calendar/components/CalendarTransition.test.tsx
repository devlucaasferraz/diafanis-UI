import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CalendarTransition } from './CalendarTransition';
const preference = vi.hoisted(() => ({ reduced: false }));
vi.mock('framer-motion', async () => {
  const actual =
    await vi.importActual<typeof import('framer-motion')>('framer-motion');
  return { ...actual, useReducedMotion: () => preference.reduced };
});
beforeEach(() => {
  preference.reduced = false;
});
describe('Transição direcional da agenda', () => {
  it('entra em sentidos opostos sem manter uma segunda grade no DOM', () => {
    const { container, rerender } = render(
      <CalendarTransition periodKey="a" direction={0}>
        <div role="region">Primeira grade</div>
      </CalendarTransition>,
    );
    expect(
      container.querySelector<HTMLElement>('.agenda-transition')!.style
        .transform,
    ).not.toContain('rotateY(');
    rerender(
      <CalendarTransition periodKey="b" direction={1}>
        <div role="region">Segunda grade</div>
      </CalendarTransition>,
    );
    const forward =
      container.querySelector<HTMLElement>('.agenda-transition')!.style
        .transform;
    rerender(
      <CalendarTransition periodKey="c" direction={-1}>
        <div role="region">Terceira grade</div>
      </CalendarTransition>,
    );
    const backward =
      container.querySelector<HTMLElement>('.agenda-transition')!.style
        .transform;
    const angle = (value: string) =>
      Number(value.match(/rotateY\(([-\d.]+)deg\)/)?.[1]);
    expect(angle(forward) * angle(backward)).toBeLessThan(0);
    expect(screen.getAllByRole('region')).toHaveLength(1);
    expect(screen.queryByText('Segunda grade')).not.toBeInTheDocument();
  });
  it('não aplica rotação ou deslocamento com movimento reduzido', () => {
    preference.reduced = true;
    const { container, rerender } = render(
      <CalendarTransition periodKey="a" direction={0}>
        Grade
      </CalendarTransition>,
    );
    rerender(
      <CalendarTransition periodKey="b" direction={1}>
        Nova grade
      </CalendarTransition>,
    );
    const transform =
      container.querySelector<HTMLElement>('.agenda-transition')!.style
        .transform;
    expect(transform).not.toMatch(/rotateY\(|translateX\(/);
    expect(screen.getByText('Nova grade')).toBeInTheDocument();
  });
});
