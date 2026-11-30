import { describe, expect, it } from 'vitest';
import { CalendarRangeCache } from './calendar-cache';
describe('Validade e limites do cache da agenda', () => {
  it('expira dados em 30 segundos e diferencia ausência de dados de cache vazio válido', () => {
    const cache = new CalendarRangeCache(),
      day = new Date(2026, 10, 30);
    expect(cache.get(day, day, 0)).toBeUndefined();
    cache.set(day, day, [], 0);
    expect(cache.get(day, day, 29999)).toEqual([]);
    expect(cache.get(day, day, 30000)).toBeUndefined();
  });
  it('limita períodos em memória e mantém o período acessado mais recentemente', () => {
    const cache = new CalendarRangeCache(30000, 2),
      a = new Date(2026, 10, 1),
      b = new Date(2026, 10, 2),
      c = new Date(2026, 10, 3);
    cache.set(a, a, [], 0);
    cache.set(b, b, [], 0);
    cache.get(a, a, 1);
    cache.set(c, c, [], 1);
    expect(cache.get(b, b, 2)).toBeUndefined();
    expect(cache.get(a, a, 2)).toEqual([]);
    cache.clear();
    expect(cache.get(a, a, 2)).toBeUndefined();
  });
});
