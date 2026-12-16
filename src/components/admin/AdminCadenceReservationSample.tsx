import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CalendarDays, Loader2, RefreshCw, Search } from "lucide-react";
import { Link } from "react-router-dom";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/components/SessionContextProvider";
import { getCadenceReservationSample } from "@/lib/channel-reservations-api";
import CadenceReservationSampleDetails from "./CadenceReservationSampleDetails";
import CadenceStatementTest from "./CadenceStatementTest";

const november = { from: "2026-11-01", to: "2026-12-01" };

export default function AdminCadenceReservationSample() {
  const { profile } = useSession();
  const isAdmin = profile?.role === "admin";
  const [input, setInput] = useState("");
  const [reservationId, setReservationId] = useState("");
  const selection = reservationId ? { reservation_id: reservationId } : november;
  const cached = useQuery({
    queryKey: ["admin-cadence-reservation-sample", profile?.id, selection],
    queryFn: () => getCadenceReservationSample(selection),
    enabled: isAdmin,
    retry: false,
  });
  const live = useMutation({
    mutationFn: (id: string) => getCadenceReservationSample({ ...selection, reservation_id: id }, true),
  });
  if (!isAdmin) return null;

  const sample = live.data?.sample ?? cached.data?.sample;
  const cachedId = cached.data?.sample?.reservation.id;
  const liveError = live.error?.message ?? (live.data?.sample === null ? "Cadence n’a pas retrouvé cette réservation. La copie importée reste visible." : null);
  const diagnostic = sample?.assignment_id ? `/admin/channel-reservations?assignment=${sample.assignment_id}` : "/admin/channel-reservations";

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = input.trim();
    if (!id || live.isPending) return;
    live.reset();
    if (id === reservationId) void cached.refetch();
    else setReservationId(id);
  }

  return (
    <Card>
      <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between sm:space-y-0">
        <div className="space-y-2">
          <CardTitle className="flex items-center gap-2 text-lg"><CalendarDays className="h-5 w-5" /> Réservation Cadence · {reservationId ? "recherche par ID" : "novembre 2026"}</CardTitle>
          <CardDescription>{reservationId ? "Recherche dans les réservations importées, toutes périodes confondues." : "Un séjour réel dont le départ est en novembre 2026, sans création de relevé."}</CardDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm"><Link to="/admin/invoice-generation">Préparer un relevé mensuel</Link></Button>
          <Button asChild variant="outline" size="sm"><Link to={diagnostic}>Ouvrir le diagnostic</Link></Button>
          {cached.isError && !reservationId ? (
            <Button variant="outline" size="sm" disabled={cached.isFetching} onClick={() => void cached.refetch()}>Réessayer</Button>
          ) : (
            <Button variant="outline" size="sm" disabled={!cached.data?.sample?.assignment_id || !cachedId || cached.isFetching || live.isPending} onClick={() => { if (cachedId) live.mutate(cachedId); }}>
              {live.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
              Lire chez Cadence
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={search} className="space-y-2">
          <Label htmlFor="cadence-reservation-search">Identifiant de réservation Cadence</Label>
          <div className="flex flex-wrap items-center gap-2">
            <Input id="cadence-reservation-search" className="min-w-44 max-w-sm flex-1" value={input} onChange={event => setInput(event.target.value)} placeholder="UUID ou ID Cadence complet" maxLength={512} autoCapitalize="none" autoComplete="off" spellCheck={false} aria-describedby="cadence-reservation-search-help" />
            <Button type="submit" disabled={!input.trim() || live.isPending}><Search className="mr-2 h-4 w-4" /> Rechercher</Button>
            {reservationId && <Button type="button" variant="ghost" disabled={live.isPending} onClick={() => { live.reset(); setInput(""); setReservationId(""); }}>Revenir à l’exemple</Button>}
          </div>
          <p id="cadence-reservation-search-help" className="text-xs text-muted-foreground">UUID avec ou sans préfixe, ou ID Cadence complet. La référence plateforme n’est pas recherchée.</p>
        </form>
        {cached.isPending && <Skeleton className="h-24 w-full" />}
        {cached.isError && <Alert variant="destructive"><AlertDescription>{cached.error.message}</AlertDescription></Alert>}
        {liveError && <Alert variant="destructive"><AlertDescription>{liveError}</AlertDescription></Alert>}
        {cached.isSuccess && !sample && <p role="status" className="break-all text-sm text-muted-foreground">
          {reservationId ? <>Aucune réservation importée ne correspond à l’ID <strong>{reservationId}</strong>.</> : "Aucune réservation confirmée avec un départ en novembre 2026 n’a été trouvée dans les imports."}
        </p>}
        {sample && <>
          <CadenceStatementTest key={`${sample.reservation.id}:${sample.fetched_at}:${sample.imported_at}`} sample={sample} />
          <CadenceReservationSampleDetails key={sample.reservation.id} sample={sample} importedSample={cached.data?.sample} />
        </>}
      </CardContent>
    </Card>
  );
}
