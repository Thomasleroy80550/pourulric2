import type { ImportedChannelReservation } from "./channel-reservations-api";

// Use a complete snapshot for one property and date scope, not a single page.
export function selectCadenceStays(records: ImportedChannelReservation[]) {
  const active = records.filter(record => record.is_active);
  const activeIds = new Set(active.map(record => record.reservation_id));
  const linkedDirectIds = new Set<string>();

  for (const record of active) {
    const id = record.reservation_id;
    const related = record.channel_reservations.payload.related_reservation_id;
    if (typeof related !== "string" || !activeIds.has(related)) continue;
    if (id.startsWith("direct_") && related.startsWith("np_")) linkedDirectIds.add(id);
    if (id.startsWith("np_") && related.startsWith("direct_")) linkedDirectIds.add(related);
  }

  return active.filter(record => !linkedDirectIds.has(record.reservation_id));
}
