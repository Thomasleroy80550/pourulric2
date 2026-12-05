import { ArrowRight, ChevronRight, Flag, House, MessageSquare } from 'lucide-react';
import { format, isValid, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { KrossbookingReservation } from '@/lib/krossbooking';
import type { groupReservationsByArrival } from '@/lib/reservation-chronology';
import { reservationChannelLabel, reservationReference, reservationStatusLabel } from '@/lib/reservation-labels';
import { cn } from '@/lib/utils';

export function BookingStatus({ status }: { status: string }) {
  const label = reservationStatusLabel(status);
  return (
    <Badge variant="secondary" className={cn(
      'max-w-full whitespace-normal rounded-full px-2.5 py-0.5 font-medium',
      label === 'Confirmée' && 'bg-emerald-50 text-emerald-800 hover:bg-emerald-50 dark:bg-emerald-950 dark:text-emerald-300 dark:hover:bg-emerald-950',
      label === 'En attente' && 'bg-amber-50 text-amber-800 hover:bg-amber-50 dark:bg-amber-950 dark:text-amber-300 dark:hover:bg-amber-950',
      label === 'Annulée' && 'bg-rose-50 text-rose-800 hover:bg-rose-50 dark:bg-rose-950 dark:text-rose-300 dark:hover:bg-rose-950',
    )}>
      {label}
    </Badge>
  );
}

type BookingAction = (booking: KrossbookingReservation) => void;

export function BookingsTimeline({ months, onDetails, onReport, onMessages }: {
  months: ReturnType<typeof groupReservationsByArrival>;
  onDetails: BookingAction;
  onReport: BookingAction;
  onMessages: BookingAction;
}) {
  return (
    <div className="space-y-5">
      {months.map(({ month, arrivals }) => {
        const monthKey = month ? format(month, 'yyyy-MM') : 'undated';
        return (
          <section key={monthKey} aria-labelledby={`bookings-month-${monthKey}`}>
            <div className="mb-2.5 flex items-center gap-2.5">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-hk-500 dark:bg-hk-300" />
              <h3 id={`bookings-month-${monthKey}`} className="text-sm font-semibold first-letter:uppercase">
                {month ? format(month, 'MMMM yyyy', { locale: fr }) : 'Date non renseignée'}
              </h3>
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground" aria-label={`${arrivals.length} réservation(s)`}>
                {arrivals.length}
              </span>
              <span aria-hidden="true" className="h-px flex-1 bg-border" />
            </div>
            <Card className="overflow-hidden rounded-2xl">
              <ul className="divide-y divide-border">
                {arrivals.map(({ booking, date }) => {
                  const departure = parseISO(booking.check_out_date);
                  const guest = booking.guest_name || 'Voyageur';
                  return (
                    <li key={booking.id} className="flex flex-col gap-2.5 p-3 transition-colors hover:bg-muted/30 sm:px-4 xl:flex-row xl:items-center xl:justify-between xl:gap-3">
                      <button
                        type="button"
                        onClick={() => onDetails(booking)}
                        aria-label={`Voir la réservation de ${guest}${date ? `, arrivée le ${format(date, 'd MMMM yyyy', { locale: fr })}` : ''}`}
                        className="group flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      >
                        <span className="flex min-h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-hk-50 text-hk-700 dark:bg-hk-700/30 dark:text-hk-200">
                          {date ? (
                            <time dateTime={format(date, 'yyyy-MM-dd')} className="text-center">
                              <span className="block text-xl font-bold leading-none tabular-nums">{format(date, 'dd')}</span>
                              <span className="text-[10px] font-semibold uppercase tracking-wide">{format(date, 'MMM', { locale: fr })}</span>
                            </time>
                          ) : '—'}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold group-hover:underline group-hover:decoration-hk-300 group-hover:underline-offset-4">{guest}</span>
                          <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                            <House aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{booking.property_name}</span>
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-muted-foreground">Réf. {reservationReference(booking)}</span>
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-1 text-xs text-muted-foreground sm:flex-row sm:items-center sm:gap-2">
                          {isValid(departure) && (
                            <span className="flex items-center gap-1 whitespace-nowrap">
                              <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                              <time dateTime={format(departure, 'yyyy-MM-dd')}>{format(departure, 'd MMM', { locale: fr })}</time>
                            </span>
                          )}
                          <ChevronRight aria-hidden="true" className="h-4 w-4 text-muted-foreground/70" />
                        </span>
                      </button>
                      <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border/60 pt-2 xl:justify-end xl:border-l xl:border-t-0 xl:pl-3 xl:pt-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <BookingStatus status={booking.status} />
                          <Badge variant="outline" className="whitespace-normal rounded-full px-2.5 py-0.5 font-medium">{reservationChannelLabel(booking.cod_channel)}</Badge>
                        </div>
                        <div className="ml-auto flex shrink-0 items-center gap-1.5">
                          <span className="mr-1 whitespace-nowrap text-sm font-semibold tabular-nums xl:min-w-[4.5rem] xl:text-right">{booking.amount}</span>
                          <Button type="button" variant="outline" size="icon" className="h-8 w-8 rounded-lg text-muted-foreground" title="Signaler un problème" aria-label={`Signaler un problème pour ${guest}`} onClick={() => onReport(booking)}>
                            <Flag aria-hidden="true" className="h-3.5 w-3.5" />
                          </Button>
                          <Button type="button" variant="outline" size="icon" className="h-8 w-8 rounded-lg text-muted-foreground" title="Messages" aria-label={`Messages pour ${guest}`} disabled={booking.reservation_source === 'owner_channel'} onClick={() => onMessages(booking)}>
                            <MessageSquare aria-hidden="true" className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>
          </section>
        );
      })}
    </div>
  );
}
