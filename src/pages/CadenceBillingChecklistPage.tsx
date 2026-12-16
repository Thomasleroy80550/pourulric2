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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';

const agencyNames: Record<string, string> = {
  'a17c8ae6-02ff-4c20-b2f2-0fc1457c565c': 'Hello Keys',
  '8db8f81d-238f-4065-a90b-97b7e9cebb58': 'Côte d’Opal',
};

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
  warning?: { error: string } | null;
};

const dateTime = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

async function readChecklistError(error: unknown) {
  const response = error instanceof FunctionsHttpError ? error.context as Response : null;
  const body = await response?.json().catch(() => null);
  return { message: body?.error ?? 'Impossible de joindre le suivi Cadence. Réessayez.', denied: response?.status === 401 || response?.status === 403 };
}

function ChecklistTable({ month, agencyId }: { month: string; agencyId: string }) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<{ loading: boolean; data: Checklist | null; error: string | null }>({ loading: true, data: null, error: null });

  useEffect(() => {
    let current = true;
    async function load() {
      const { data, error } = await supabase.functions.invoke<Checklist>('cadence-billing-checklist', { body: { month, agency_id: agencyId } });
      if (!current) return;
      if (error || !data) {
        const { message, denied } = await readChecklistError(error);
        if (current) setState(previous => ({ loading: false, data: denied ? null : previous.data, error: message }));
      } else {
        setState({ loading: false, data, error: null });
      }
    }
    void load();
    return () => { current = false; };
  }, [month, agencyId, revision]);

  const { data } = state;
  const warning = state.error ?? (data?.stale ? data.warning?.error ?? 'La checklist Cadence n’a pas pu être actualisée.' : null);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {data ? <p className="text-sm text-muted-foreground">Dernière lecture réussie : {dateTime.format(new Date(data.fetched_at))}</p> : <span />}
        <Button type="button" variant="outline" size="sm" onClick={() => {
          setState(previous => ({ ...previous, loading: true, error: null }));
          setRevision(value => value + 1);
        }} disabled={state.loading}>
          <RefreshCw className="mr-2 h-4 w-4" /> Actualiser
        </Button>
      </div>
      {state.loading && <p role="status" className="rounded-md border p-4 text-sm text-muted-foreground">Chargement de la checklist Cadence…</p>}
      {warning && <Alert variant={data ? 'default' : 'destructive'}>
        <AlertTitle>{data ? 'Liste non actualisée' : 'Checklist non disponible'}</AlertTitle>
        <AlertDescription>{warning}{data && ' La dernière liste réussie pour cette agence et ce mois est affichée.'}</AlertDescription>
      </Alert>}
      {data && <>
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
                <TableHead>Relevé local</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.checklist.map(row => (
                <TableRow key={`${row.agency_id}:${row.property_id}`} className={row.statement_generated ? 'bg-emerald-50/80 hover:bg-emerald-100/70 dark:bg-emerald-950/25 dark:hover:bg-emerald-950/45' : undefined}>
                  <TableCell className="font-medium">{row.property_name || row.property_id}</TableCell>
                  <TableCell>{agencyNames[row.agency_id] ?? row.agency_id}</TableCell>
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
              {!data.checklist.length && <TableRow><TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                {warning ? 'La dernière liste enregistrée ne contient aucun relevé.' : 'Aucun relevé pour ce mois dans votre périmètre.'}
              </TableCell></TableRow>}
            </TableBody>
          </Table>
        </div>
      </>}
    </div>
  );
}

function AuthorizedChecklist() {
  const [month, setMonth] = useState(() => format(new Date(), 'yyyy-MM'));
  const [agencyId, setAgencyId] = useState('');
  const [access, setAccess] = useState<{ agencies: string[] } | { error: string } | null>(null);
  const [revision, setRevision] = useState(0);
  const validMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(month);

  useEffect(() => {
    let current = true;
    async function load() {
      const { data, error } = await supabase.functions.invoke<{ agency_ids: string[] }>('cadence-billing-checklist', { body: { action: 'agencies' } });
      if (!current) return;
      if (error || !data?.agency_ids?.length) {
        const { message } = await readChecklistError(error);
        if (current) setAccess({ error: message });
        return;
      }
      setAccess({ agencies: data.agency_ids });
      setAgencyId(data.agency_ids[0]);
    }
    void load();
    return () => { current = false; };
  }, [revision]);

  if (!access) return <p role="status" className="text-sm text-muted-foreground">Vérification des agences autorisées…</p>;
  if ('error' in access) return <Alert variant="destructive">
    <AlertTitle>Checklist non disponible</AlertTitle>
    <AlertDescription>{access.error} <Button variant="link" size="sm" className="h-auto p-0" onClick={() => { setAccess(null); setRevision(value => value + 1); }}>Réessayer</Button></AlertDescription>
  </Alert>;

  return <>
    <div className="grid gap-4 sm:grid-cols-[minmax(0,16rem)_minmax(0,14rem)]">
      <div className="space-y-2">
        <Label htmlFor="cadence-checklist-agency">Agence de facturation</Label>
        <Select value={agencyId} onValueChange={setAgencyId}>
          <SelectTrigger id="cadence-checklist-agency"><SelectValue placeholder="Sélectionner une agence" /></SelectTrigger>
          <SelectContent>{access.agencies.map(id => <SelectItem key={id} value={id}>{agencyNames[id] ?? id}</SelectItem>)}</SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">Seules les agences de votre périmètre de facturation sont proposées.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="cadence-checklist-month">Mois</Label>
        <Input id="cadence-checklist-month" type="month" value={month} onChange={event => setMonth(event.target.value)} />
      </div>
    </div>
    {!validMonth ? <p className="text-sm text-muted-foreground">Sélectionnez un mois pour afficher la checklist.</p> : agencyId && (
      <ChecklistTable key={`${agencyId}:${month}`} agencyId={agencyId} month={month} />
    )}
  </>;
}

export default function CadenceBillingChecklistPage() {
  const { session, profile, loading } = useSession();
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
          {loading ? <p role="status" className="text-sm text-muted-foreground">Vérification de la session…</p> : session ? (
            <AuthorizedChecklist key={session.user.id} />
          ) : <p className="text-sm text-muted-foreground">Connectez-vous pour consulter la checklist.</p>}
        </CardContent>
      </Card>
    </main>
  );
}
