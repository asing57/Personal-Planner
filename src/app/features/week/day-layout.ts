import { PlannerEvent } from '../../data/models';

export interface PlacedEvent {
  event: PlannerEvent;
  lane: number;
  lanes: number;
}

/** Puts overlapping events side by side. Expects events sorted by start time. */
export function layOutDay(events: readonly PlannerEvent[]): PlacedEvent[] {
  const placed: PlacedEvent[] = [];
  let group: PlacedEvent[] = [];
  let laneEnds: number[] = [];

  const closeGroup = () => {
    for (const item of group) item.lanes = laneEnds.length;
    placed.push(...group);
    group = [];
    laneEnds = [];
  };

  for (const event of events) {
    if (laneEnds.length && laneEnds.every((end) => end <= event.start)) closeGroup();
    const free = laneEnds.findIndex((end) => end <= event.start);
    const lane = free < 0 ? laneEnds.length : free;
    laneEnds[lane] = event.start + event.minutes;
    group.push({ event, lane, lanes: 1 });
  }
  closeGroup();
  return placed;
}
