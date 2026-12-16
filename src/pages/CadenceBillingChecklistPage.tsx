import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { ArrowLeft, ClipboardList, FilePlus2, RefreshCw } from 'lucide-react';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { useSession } from '@/components/SessionContextProvider';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';

type Checklist = {
  checklist: {
    agency_id: string;
    property_id: string;
    property_name: string;
    departures: number;
    owner_nights: number;
    missing_commissions: number;
    done: boolean;
    statement_generated?: boolean | null;
  }[];
  fetched_at: string;
  stale: boolean;
};

type LoadState = { status: 'loading' } | { status: 'failed'; message: string } | { status: 'ready'; data: Checklist };
const dateTime = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

function ChecklistTable({ month }: { month: string }) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  useEffect(() => {
    let current = true;
    async function load() {
      const { data, error } = await supabase.functions.invoke<Checklist>('cadence-billing-checklist', { body: { month } });
      if (!current) return;
      if (error || !data) {
        const response = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
        if (current) setState({ status: 'failed', message: response?.error ?? 'Impossible de joindre le suivi Cadence. Réessayez.' });
      } else {
        setState({ status: 'ready', data });
      }
    }
    void load();
    return () => { current = false; };
  }, [month, revision]);

  const data = state.status === 'ready' ? state.data : null;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {data ? <p className="text-sm text-muted-foreground">Dernière lecture réussie : {dateTime.format(new Date(data.fetched_at))}</p> : <span />}
        <Button type="button" variant="outline" size="sm" onClick={() => {
          setState({ status: 'loading' });
          setRevision(value => value + 1);
        }} disabled={state.status === 'loading'}>
          <RefreshCw className="mr-2 h-4 w-4" /> Actualiser
        </Button>
      </div>
      {state.status === 'loading' && <p role="status" className="rounded-md border p-4 text-sm text-muted-foreground">Chargement de la checklist Cadence…</p>}
      {state.status === 'failed' && <Alert variant="destructive"><AlertTitle>Checklist non disponible</AlertTitle><AlertDescription>{state.message}</AlertDescription></Alert>}
      {data && <>
        {data.stale && <Alert><AlertTitle>Cadence n’a pas répondu à l’actualisation</AlertTitle><AlertDescription>La dernière liste réussie pour ce mois est affichée.</AlertDescription></Alert>}
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Logement</TableHead>
                <TableHead>Agence</TableHead>
                <TableHead className="text-right">Départs voyageurs</TableHead>
                <TableHead className="text-right">Nuits propriétaire</TableHead>
                <TableHead className="text-right">Commissions à vérifier</TableHead>
                <TableHead>Statut Cadence</TableHead>
                <TableHead>Relevé Hello Keys</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.checklist.map(row => (
                <TableRow key={`${row.agency_id}:${row.property_id}`} className={row.statement_generated ? 'bg-emerald-50/80 hover:bg-emerald-100/70 dark:bg-emerald-950/25 dark:hover:bg-emerald-950/45' : undefined}>
                  <TableCell className="font-medium">{row.property_name || row.property_id}</TableCell>
                  <TableCell>{row.agency_id}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.departures}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.owner_nights}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.missing_commissions}</TableCell>
                  <TableCell className="whitespace-nowrap"><Badge variant={row.done ? 'secondary' : 'outline'}>{row.done ? 'Traité' : 'Non traité'}</Badge></TableCell>
                  <TableCell className="whitespace-nowrap">
                    {row.statement_generated ? (
                      <Badge variant="outline" className="border-emerald-300 bg-emerald-100 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">Relevé généré</Badge>
                    ) : <span className="text-sm text-muted-foreground">{row.statement_generated === false ? 'Non généré' : 'Non vérifié'}</span>}
                  </TableCell>
                </TableRow>
              ))}
              {!data.checklist.length && <TableRow><TableCell colSpan={7} className="py-8 text-center text-muted-foreground">Aucun départ voyageur ni nuit propriétaire dans votre périmètre ce mois-ci.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </div>
      </>}
    </div>
  );
}

export default function CadenceBillingChecklistPage() {
  const { session, profile, loading } = useSession();
  const [month, setMonth] = useState(() => format(new Date(), 'yyyy-MM'));
  const validMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
  const isAdmin = profile?.role === 'admin';

  return (
    <main className="container mx-auto max-w-6xl space-y-5 px-4 py-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" size="sm" asChild><Link to={isAdmin ? '/admin/billing-status' : '/'}><ArrowLeft className="mr-2 h-4 w-4" />{isAdmin ? 'Statuts de facturation' : 'Retour à l’accueil'}</Link></Button>
        {session && isAdmin && (
          <Button asChild size="sm">
            <Link to="/admin/invoice-generation"><FilePlus2 className="mr-2 h-4 w-4" aria-hidden="true" /> Générer le relevé</Link>
          </Button>
        )}
      </div>
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-baseline gap-2">
            <CardTitle className="flex items-center gap-2"><ClipboardList className="h-5 w-5 text-primary" /> Checklist mensuelle Cadence</CardTitle>
            <Badge variant="outline">Production · Lecture seule</Badge>
          </div>
          <CardDescription>Suivi des départs et des nuits propriétaire. « Traité » correspond à la case Cadence : ce n’est pas un statut de facture.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? <p role="status" className="text-sm text-muted-foreground">Vérification de la session…</p> : session ? <>
            <div className="max-w-56 space-y-2">
              <Label htmlFor="cadence-checklist-month">Mois</Label>
              <Input id="cadence-checklist-month" type="month" value={month} onChange={event => setMonth(event.target.value)} />
            </div>
            {validMonth ? <ChecklistTable key={`${session.user.id}:${month}`} month={month} /> : <p className="text-sm text-muted-foreground">Sélectionnez un mois pour afficher la checklist.</p>}
          </> : <p className="text-sm text-muted-foreground">Connectez-vous pour consulter la checklist.</p>}
        </CardContent>
      </Card>
    </main>
  );
}
