import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownWideNarrow, CalendarClock, CalendarDays, ChevronRight, History, House } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { groupReservationsByArrival } from '@/lib/reservation-chronology';
import { reservationChannelLabel } from '@/lib/reservation-labels';
import V4Layout from './V4Layout';
import ChannelBadge from './ChannelBadge';
import { useV4Reservations, upcomingReservations, pastReservations, channelOf, amountOf, formatEuro, nightsOf } from './v4-data';

const bookingTabs = [
  { key: 'upcoming', label: 'À venir', icon: CalendarClock, order: 'Arrivées les plus proches en premier' },
  { key: 'past', label: 'Passées', icon: History, order: 'Arrivées les plus récentes en premier' },
] as const;
const historyLimit = 30;

type BookingTab = typeof bookingTabs[number]['key'];

export default function BookingsV4() {
  const [tab, setTab] = useState<BookingTab>('upcoming');
  const { reservations, isLoading } = useV4Reservations();
  const upcoming = useMemo(() => upcomingReservations(reservations), [reservations]);
  const past = useMemo(() => pastReservations(reservations), [reservations]);
  const list = tab === 'upcoming' ? upcoming : past;
  const months = useMemo(
    () => groupReservationsByArrival(tab === 'past' ? list.slice(0, historyLimit) : list, tab === 'past' ? 'descending' : 'ascending'),
    [tab, list],
  );

  return (
    <V4Layout>
      <div className="space-y-4 px-4 pt-5">
        <header className="relative isolate overflow-hidden rounded-[1.65rem] bg-gradient-to-br from-slate-950 via-hk-700 to-hk-500 px-5 py-6 text-white shadow-lg shadow-hk-700/15">
          <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full border border-white/20 shadow-[0_0_0_18px_rgba(255,255,255,0.07),0_0_0_36px_rgba(255,255,255,0.04)]" />
          <div className="relative">
            <p className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-semibold text-hk-50">
              <CalendarDays aria-hidden="true" className="h-3.5 w-3.5" /> Vos séjours
            </p>
            <h1 className="mt-3 text-[1.75rem] font-semibold leading-tight tracking-tight">Réservations</h1>
            <p className="mt-1 text-sm text-hk-100">Vos arrivées, mois par mois.</p>
          </div>
        </header>

        <Tabs value={tab} onValueChange={(value) => setTab(value as BookingTab)}>
          <TabsList aria-label="Période des séjours" className="grid h-auto w-full grid-cols-2 rounded-2xl border border-slate-200/70 bg-white/75 p-1 shadow-sm">
            {bookingTabs.map(({ key, label, icon: Icon }) => (
              <TabsTrigger key={key} value={key} className="gap-1.5 rounded-xl py-2.5 font-semibold text-slate-600 data-[state=active]:bg-hk-600 data-[state=active]:text-white">
                <Icon aria-hidden="true" className="h-4 w-4" /> {label}
              </TabsTrigger>
            ))}
          </TabsList>

          {bookingTabs.map(({ key, order }) => (
            <TabsContent key={key} value={key} aria-busy={isLoading} className="space-y-4 rounded-2xl">
              {key === tab && (
                <>
                  <p className="flex items-center gap-1.5 px-1 text-xs font-medium text-slate-600">
                    <ArrowDownWideNarrow aria-hidden="true" className="h-3.5 w-3.5 text-hk-600" /> {order}
                  </p>
                  {isLoading ? (
                    <div className="space-y-2.5" aria-hidden="true">
                      <Skeleton className="h-5 w-28 rounded-full bg-white/70" />
                      <Skeleton className="h-24 rounded-2xl bg-white/70" />
                      <Skeleton className="h-24 rounded-2xl bg-white/70" />
                      <Skeleton className="h-24 rounded-2xl bg-white/70" />
                    </div>
                  ) : months.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200/70 bg-white px-4 py-7 text-center shadow-sm">
                      <CalendarDays aria-hidden="true" className="mx-auto mb-2 h-9 w-9 rounded-xl bg-hk-50 p-2 text-hk-600" />
                      <p className="text-sm font-semibold text-slate-900">Aucune réservation {tab === 'upcoming' ? 'à venir' : 'passée'}</p>
                    </div>
                  ) : (
                    months.map(({ month, arrivals }) => {
                      const monthKey = month ? format(month, 'yyyy-MM') : 'undated';
                      return (
                        <section key={monthKey} aria-labelledby={`mobile-bookings-month-${monthKey}`}>
                          <div className="mb-2 flex items-center gap-2 px-1">
                            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-hk-500" />
                            <h2 id={`mobile-bookings-month-${monthKey}`} className="text-sm font-semibold text-slate-800 first-letter:uppercase">
                              {month ? format(month, 'MMMM yyyy', { locale: fr }) : 'Date non renseignée'}
                            </h2>
                            <span className="h-px flex-1 bg-slate-300/70" aria-hidden="true" />
                            <span className="rounded-full bg-white/75 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-hk-700" aria-label={`${arrivals.length} réservation(s)`}>{arrivals.length}</span>
                          </div>
                          <ul className="space-y-2">
                            {arrivals.map(({ booking, date }) => {
                              const amount = amountOf(booking);
                              const departure = parseISO(booking.check_out_date);
                              const nights = nightsOf(booking);
                              const guests = booking.n_guests;
                              return (
                                <li key={booking.id}>
                                  <Link to={`/v4/reservations/${booking.id}`} className="flex items-start gap-2.5 rounded-2xl border border-slate-200/70 bg-white p-3 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hk-500 active:bg-hk-50 min-[360px]:gap-3">
                                    <div className="flex h-12 w-11 shrink-0 items-center justify-center rounded-xl bg-hk-50 text-hk-700">
                                      {date ? (
                                        <time dateTime={format(date, 'yyyy-MM-dd')} aria-label={`Arrivée le ${format(date, 'd MMMM yyyy', { locale: fr })}`} className="text-center">
                                          <span className="block text-xl font-bold leading-none tabular-nums">{format(date, 'dd')}</span>
                                          <span className="text-[9px] font-semibold uppercase tracking-wide">{format(date, 'MMM', { locale: fr })}</span>
                                        </time>
                                      ) : '—'}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <p className="truncate text-sm font-semibold text-slate-900">{booking.guest_name || 'Voyageur'}</p>
                                      {booking.property_name && (
                                        <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-600">
                                          <House aria-hidden="true" className="h-3 w-3 shrink-0" /> <span className="truncate">{booking.property_name}</span>
                                        </p>
                                      )}
                                      <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                                        Départ le <time dateTime={format(departure, 'yyyy-MM-dd')}>{format(departure, 'd MMM', { locale: fr })}</time>
                                      </p>
                                      {(nights > 0 || !!guests) && (
                                        <p className="text-xs leading-relaxed text-slate-500">
                                          {nights > 0 && <>{nights} nuit{nights > 1 ? 's' : ''}</>}
                                          {nights > 0 && !!guests && ' · '}
                                          {!!guests && <>{guests} voyageur{guests > 1 ? 's' : ''}</>}
                                        </p>
                                      )}
                                    </div>
                                    <div className="flex shrink-0 flex-col items-end self-stretch">
                                      <div className="flex items-center gap-1">
                                        <span className="sr-only">Canal : {reservationChannelLabel(booking.cod_channel || booking.channel_identifier)}</span>
                                        <span aria-hidden="true"><ChannelBadge channel={channelOf(booking)} /></span>
                                        <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 text-slate-400" />
                                      </div>
                                      {amount > 0 && <p className="mt-auto pt-2 text-right text-sm font-bold tabular-nums text-slate-900">{formatEuro(amount)}</p>}
                                    </div>
                                  </Link>
                                </li>
                              );
                            })}
                          </ul>
                        </section>
                      );
                    })
                  )}
                  {!isLoading && tab === 'past' && past.length > historyLimit && (
                    <p className="px-1 text-center text-xs text-slate-500">Les {historyLimit} dernières réservations sont affichées.</p>
                  )}
                </>
              )}
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </V4Layout>
  );
}
