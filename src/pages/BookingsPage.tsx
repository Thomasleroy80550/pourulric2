import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, ArrowDownWideNarrow, CalendarDays, Euro } from 'lucide-react';
import { endOfDay, format, isValid, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import MainLayout from '@/components/MainLayout';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { BookingsFilters, defaultBookingFilters } from '@/components/bookings/BookingsFilters';
import { BookingStatus, BookingsTimeline } from '@/components/bookings/BookingsTimeline';
import ReportProblemDialog from '@/components/ReportProblemDialog';
import MessagesDialog from '@/components/MessagesDialog';
import BannedUserMessage from '@/components/BannedUserMessage';
import SuspendedAccountMessage from '@/components/SuspendedAccountMessage';
import { useSession } from '@/components/SessionContextProvider';
import { useOwnerReservationFeed } from '@/hooks/use-owner-reservation-feed';
import { fetchKrossbookingReservations, type KrossbookingReservation as Booking } from '@/lib/krossbooking';
import { groupReservationsByArrival } from '@/lib/reservation-chronology';
import { reservationChannelLabel, reservationReference } from '@/lib/reservation-labels';
import { getUserRooms, type UserRoom } from '@/lib/user-room-api';

const euro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });

function formatBookingDate(value: string) {
  const date = parseISO(value);
  return isValid(date) ? format(date, 'd MMMM yyyy', { locale: fr }) : '—';
}

export default function BookingsPage() {
  const { profile } = useSession();
  const [legacyBookings, setLegacyBookings] = useState<Booking[]>([]);
  const [legacyRooms, setLegacyRooms] = useState<UserRoom[]>([]);
  const [loadingLegacy, setLoadingLegacy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState(defaultBookingFilters);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [isReportDialogOpen, setIsReportDialogOpen] = useState(false);
  const [bookingToReport, setBookingToReport] = useState<Booking | null>(null);
  const [isMessagesDialogOpen, setIsMessagesDialogOpen] = useState(false);
  const [bookingForMessages, setBookingForMessages] = useState<Booking | null>(null);
  const { rooms, reservations, isLoading: loadingChannel } = useOwnerReservationFeed(legacyRooms, legacyBookings);
  const loading = loadingLegacy || loadingChannel;
  const currentYear = new Date().getFullYear();

  useEffect(() => {
    if (profile?.is_banned || profile?.is_payment_suspended) {
      setLoadingLegacy(false);
      return;
    }

    async function loadBookings() {
      setLoadingLegacy(true);
      setError(null);
      try {
        const userRooms = await getUserRooms();
        setLegacyRooms(userRooms);
        setLegacyBookings(await fetchKrossbookingReservations(userRooms));
      } catch (error) {
        setError(error instanceof Error ? error.message : 'Le chargement des réservations a échoué.');
      } finally {
        setLoadingLegacy(false);
      }
    }
    void loadBookings();
  }, [profile]);

  const filteredBookings = useMemo(() => {
    const from = filters.from ? parseISO(filters.from) : null;
    const to = filters.to ? endOfDay(parseISO(filters.to)) : null;
    return reservations.filter((booking) => {
      const arrival = parseISO(booking.check_in_date);
      return arrival.getFullYear() === currentYear
        && (filters.room === 'all' || booking.krossbooking_room_id === filters.room)
        && (filters.status === 'all' || booking.status?.toUpperCase() === filters.status)
        && (filters.channel === 'all' || (booking.cod_channel || 'UNKNOWN').toUpperCase() === filters.channel)
        && (!from || arrival >= from)
        && (!to || arrival <= to);
    });
  }, [reservations, filters, currentYear]);

  const months = useMemo(() => groupReservationsByArrival(filteredBookings, 'descending'), [filteredBookings]);
  const totalAmount = filteredBookings.reduce((sum, booking) => {
    const amount = parseFloat(booking.amount.replace(',', '.').replace(/[^\d.-]/g, ''));
    return sum + (Number.isFinite(amount) ? amount : 0);
  }, 0);

  if (profile?.is_banned) return <MainLayout><BannedUserMessage /></MainLayout>;
  if (profile?.is_payment_suspended) return <MainLayout><SuspendedAccountMessage /></MainLayout>;

  return (
    <MainLayout>
      <div className="mx-auto max-w-6xl space-y-5 pb-5">
        <header className="relative isolate overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-slate-950 via-hk-700 to-hk-500 p-5 text-white shadow-lg shadow-hk-700/10 sm:p-7">
          <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full border border-white/15 shadow-[0_0_0_28px_rgba(255,255,255,0.06),0_0_0_56px_rgba(255,255,255,0.04)]" />
          <div className="relative flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-hk-50">
                <CalendarDays aria-hidden="true" className="h-3.5 w-3.5" /> Séjours · {currentYear}
              </p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Réservations</h1>
              <p className="mt-1.5 text-sm text-hk-100">Retrouvez les séjours de vos logements, mois par mois.</p>
            </div>
            {!error && (
              <dl aria-label="Résumé des réservations affichées" className="grid w-full grid-cols-2 divide-x divide-white/15 rounded-2xl border border-white/15 bg-slate-950/20 py-3 sm:w-auto">
                <div className="min-w-0 px-4">
                  <dt className="text-xs font-medium text-hk-100">Réservations affichées</dt>
                  <dd className="mt-1 text-lg font-semibold tabular-nums">{loading ? <Skeleton className="my-1 h-5 w-10 bg-white/20" /> : filteredBookings.length}</dd>
                </div>
                <div className="min-w-0 px-4">
                  <dt className="flex items-center gap-1 text-xs font-medium text-hk-100"><Euro aria-hidden="true" className="h-3 w-3" /> Total affiché</dt>
                  <dd className="mt-1 text-lg font-semibold tabular-nums">{loading ? <Skeleton className="my-1 h-5 w-20 bg-white/20" /> : euro.format(totalAmount)}</dd>
                </div>
              </dl>
            )}
          </div>
        </header>

        <BookingsFilters filters={filters} onChange={setFilters} rooms={rooms} loading={loading} />

        <section aria-labelledby="booking-list-heading" aria-busy={loading} className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
            <h2 id="booking-list-heading" className="text-lg font-semibold tracking-tight">Liste des séjours</h2>
            <p className="flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
              <ArrowDownWideNarrow aria-hidden="true" className="h-3.5 w-3.5 text-primary" /> Arrivées les plus récentes en premier
            </p>
          </div>
          {loading ? (
            <div className="space-y-2.5" aria-hidden="true">
              <Skeleton className="h-5 w-32 rounded-full" />
              <Skeleton className="h-20 rounded-2xl" />
              <Skeleton className="h-20 rounded-2xl" />
              <Skeleton className="h-20 rounded-2xl" />
            </div>
          ) : error ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Impossible de charger les réservations</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : filteredBookings.length === 0 ? (
            <Card className="flex flex-col items-center rounded-2xl px-5 py-8 text-center">
              <span className="mb-3 rounded-xl bg-hk-50 p-3 text-hk-700 dark:bg-hk-700/30 dark:text-hk-200"><CalendarDays aria-hidden="true" className="h-5 w-5" /></span>
              <p className="font-semibold">{rooms.length === 0 ? 'Aucun logement configuré' : 'Aucune réservation trouvée'}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {rooms.length === 0 ? 'Ajoutez vos logements depuis Mon Profil pour voir vos réservations.' : `Aucun séjour en ${currentYear} ne correspond aux filtres sélectionnés.`}
              </p>
            </Card>
          ) : (
            <BookingsTimeline
              months={months}
              onDetails={setSelectedBooking}
              onReport={(booking) => { setBookingToReport(booking); setIsReportDialogOpen(true); }}
              onMessages={(booking) => { setBookingForMessages(booking); setIsMessagesDialogOpen(true); }}
            />
          )}
        </section>
      </div>

      <Dialog open={selectedBooking !== null} onOpenChange={(open) => { if (!open) setSelectedBooking(null); }}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Détails de la réservation</DialogTitle>
            <DialogDescription>Informations sur le séjour sélectionné.</DialogDescription>
          </DialogHeader>
          {selectedBooking && (
            <dl className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-x-4 gap-y-3 rounded-xl bg-muted/60 p-4 text-sm [&>dt]:text-muted-foreground">
              <dt>Référence</dt><dd className="break-words font-medium">{reservationReference(selectedBooking)}</dd>
              <dt>Voyageur</dt><dd>{selectedBooking.guest_name}</dd>
              <dt>Logement</dt><dd>{selectedBooking.property_name}</dd>
              <dt>Canal</dt><dd>{reservationChannelLabel(selectedBooking.cod_channel)}</dd>
              <dt>Arrivée</dt><dd>{formatBookingDate(selectedBooking.check_in_date)}</dd>
              <dt>Départ</dt><dd>{formatBookingDate(selectedBooking.check_out_date)}</dd>
              <dt>Statut</dt><dd><BookingStatus status={selectedBooking.status} /></dd>
              <dt>Montant</dt><dd className="font-semibold">{selectedBooking.amount}</dd>
              <dt>Taxe de séjour</dt><dd>{euro.format(selectedBooking.tourist_tax_amount ?? 0)}</dd>
              <dt>Frais de ménage</dt><dd>{euro.format(selectedBooking.cleaning_fee_amount ?? 0)}</dd>
              {(selectedBooking.ota_commissions_collected ?? 0) > 0 && (
                <><dt>Commissions OTA perçues</dt><dd>{euro.format(selectedBooking.ota_commissions_collected!)}</dd></>
              )}
              {(selectedBooking.ota_commissions_deducted ?? 0) > 0 && (
                <><dt>Commissions OTA déduites</dt><dd>{euro.format(selectedBooking.ota_commissions_deducted!)}</dd></>
              )}
            </dl>
          )}
        </DialogContent>
      </Dialog>

      <ReportProblemDialog
        isOpen={isReportDialogOpen}
        onOpenChange={setIsReportDialogOpen}
        booking={bookingToReport}
        onReportSubmitted={() => setIsReportDialogOpen(false)}
      />
      <MessagesDialog
        isOpen={isMessagesDialogOpen}
        onOpenChange={setIsMessagesDialogOpen}
        booking={bookingForMessages}
      />
    </MainLayout>
  );
}
