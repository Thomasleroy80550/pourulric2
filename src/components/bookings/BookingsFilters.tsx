import { SlidersHorizontal, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { reservationChannelLabel, reservationStatusLabel } from '@/lib/reservation-labels';
import type { UserRoom } from '@/lib/user-room-api';

export const defaultBookingFilters = { room: 'all', status: 'all', channel: 'all', from: '', to: '' };
export type BookingFilters = typeof defaultBookingFilters;

const statuses = ['CONFIRMED', 'PENDING', 'CANC', 'PROPRI', 'PROP0'];
const channels = ['AIRBNB', 'BOOKING', 'ABRITEL', 'DIRECT', 'HELLOKEYS', 'UNKNOWN'];

export function BookingsFilters({ filters, onChange, rooms, loading }: {
  filters: BookingFilters;
  onChange: (filters: BookingFilters) => void;
  rooms: UserRoom[];
  loading: boolean;
}) {
  const change = (field: keyof BookingFilters, value: string) => onChange({ ...filters, [field]: value });
  const hasFilters = filters.room !== 'all' || filters.status !== 'all' || filters.channel !== 'all' || Boolean(filters.from || filters.to);

  return (
    <Card className="rounded-2xl px-4 py-3.5 sm:px-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <SlidersHorizontal aria-hidden="true" className="h-4 w-4 text-primary" />
          Filtrer les réservations
        </h2>
        {hasFilters && (
          <Button type="button" variant="ghost" size="sm" className="h-8 gap-1.5 px-2 text-muted-foreground" onClick={() => onChange(defaultBookingFilters)}>
            <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
            Réinitialiser
          </Button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {loading ? (
          Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="h-[3.625rem] rounded-xl" />)
        ) : (
          <>
            <div className="col-span-2 min-w-0 space-y-1 sm:col-span-1">
              <Label htmlFor="booking-filter-room" className="text-xs text-muted-foreground">Logement</Label>
              <Select value={filters.room} onValueChange={(value) => change('room', value)}>
                <SelectTrigger id="booking-filter-room" className="h-9 rounded-lg"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les logements</SelectItem>
                  {rooms.map((room) => <SelectItem key={room.id} value={room.room_id}>{room.room_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-0 space-y-1">
              <Label htmlFor="booking-filter-status" className="text-xs text-muted-foreground">Statut</Label>
              <Select value={filters.status} onValueChange={(value) => change('status', value)}>
                <SelectTrigger id="booking-filter-status" className="h-9 rounded-lg"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les statuts</SelectItem>
                  {statuses.map((status) => <SelectItem key={status} value={status}>{reservationStatusLabel(status)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-0 space-y-1">
              <Label htmlFor="booking-filter-channel" className="text-xs text-muted-foreground">Canal</Label>
              <Select value={filters.channel} onValueChange={(value) => change('channel', value)}>
                <SelectTrigger id="booking-filter-channel" className="h-9 rounded-lg"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les canaux</SelectItem>
                  {channels.map((channel) => <SelectItem key={channel} value={channel}>{reservationChannelLabel(channel)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-0 space-y-1">
              <Label htmlFor="booking-filter-from" className="text-xs text-muted-foreground">Arrivées du</Label>
              <Input id="booking-filter-from" type="date" value={filters.from} onChange={(event) => change('from', event.target.value)} className="h-9 min-w-0 rounded-lg" />
            </div>
            <div className="min-w-0 space-y-1">
              <Label htmlFor="booking-filter-to" className="text-xs text-muted-foreground">Au</Label>
              <Input id="booking-filter-to" type="date" value={filters.to} onChange={(event) => change('to', event.target.value)} className="h-9 min-w-0 rounded-lg" />
            </div>
          </>
        )}
      </div>
    </Card>
  );
}
