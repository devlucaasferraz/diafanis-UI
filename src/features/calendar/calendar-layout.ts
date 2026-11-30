import type { AgendaEvent } from './calendar-api.types';
import { minutesOnDay, occursOn } from './calendar-dates';
export interface PositionedEvent {
  event: AgendaEvent;
  start: number;
  end: number;
  lane: number;
  columns: number;
  height: number;
}
/** Exact minute geometry; collision groups also include the minimum pointer target. */
export function layoutDay(
  events: AgendaEvent[],
  day: Date,
  minimumHeight = 20,
): PositionedEvent[] {
  const items = events
    .filter((event) => !event.dia_inteiro && occursOn(event, day))
    .map((event) => {
      const start = minutesOnDay(new Date(event.data_inicio), day),
        end = minutesOnDay(new Date(event.data_fim), day);
      return {
        event,
        start,
        end,
        height: Math.max(end - start, minimumHeight),
        lane: 0,
        columns: 1,
      };
    })
    .sort((a, b) => a.start - b.start || b.end - a.end);
  let group: PositionedEvent[] = [],
    groupEnd = -1;
  const finish = () => {
    const lanes: number[] = [];
    for (const item of group) {
      let lane = lanes.findIndex((end) => end <= item.start);
      if (lane === -1) lane = lanes.length;
      lanes[lane] = item.start + item.height;
      item.lane = lane;
    }
    group.forEach((item) => {
      item.columns = lanes.length;
    });
  };
  for (const item of items) {
    if (item.start >= groupEnd) {
      finish();
      group = [];
      groupEnd = -1;
    }
    group.push(item);
    groupEnd = Math.max(groupEnd, item.start + item.height);
  }
  finish();
  return items;
}
export function weekHours(events: AgendaEvent[], days: Date[]) {
  const items = days.flatMap((day) => layoutDay(events, day));
  return hoursForLayouts(items);
}
export function hoursForLayouts(items: PositionedEvent[]) {
  return {
    start: Math.min(
      8 * 60,
      ...items.map((item) => Math.floor(item.start / 60) * 60),
    ),
    end: Math.min(
      1440,
      Math.max(
        18 * 60,
        ...items.map((item) => Math.ceil((item.start + item.height) / 60) * 60),
      ),
    ),
  };
}

export interface EventOverlapGroup {
  items: PositionedEvent[];
  start: number;
  height: number;
}

/** Collect connected collisions, keeping unrelated appointments at their own time. */
export function groupDayOverlaps(
  items: PositionedEvent[],
): EventOverlapGroup[] {
  const groups: EventOverlapGroup[] = [];
  for (const item of items) {
    const previous = groups[groups.length - 1];
    const end = item.start + item.height;
    if (previous && item.start < previous.start + previous.height) {
      previous.items.push(item);
      previous.height =
        Math.max(previous.start + previous.height, end) - previous.start;
    } else {
      groups.push({ items: [item], start: item.start, height: item.height });
    }
  }
  return groups;
}
