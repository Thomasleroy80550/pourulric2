import { isValid, parseISO } from 'date-fns';
import type { KrossbookingReservation } from './krossbooking';

type Arrival = { booking: KrossbookingReservation; date: Date | null };
type ArrivalMonth = { month: Date | null; arrivals: Arrival[] };

export function groupReservationsByArrival(
  bookings: KrossbookingReservation[],
  order: 'ascending' | 'descending' = 'ascending',
): ArrivalMonth[] {
  const arrivals = bookings.map((booking): Arrival => {
    const date = parseISO(booking.check_in_date);
    return { booking, date: isValid(date) ? date : null };
  });

  arrivals.sort((a, b) => {
    if (!a.date) return b.date ? 1 : 0;
    if (!b.date) return -1;
    const difference = a.date.getTime() - b.date.getTime();
    return order === 'ascending' ? difference : -difference;
  });

  const months = new Map<number | null, ArrivalMonth>();
  for (const arrival of arrivals) {
    const { date } = arrival;
    const key = date ? date.getFullYear() * 12 + date.getMonth() : null;
    const group = months.get(key);
    if (group) group.arrivals.push(arrival);
    else months.set(key, { month: date, arrivals: [arrival] });
  }
  return [...months.values()];
}
