import { serve } from 'https://deno.land/std@0.190.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';
import { isUuid, parseChecklist, propertyKey, scopeAndSortChecklist, type ChecklistRow } from './checklist.ts';

const endpoint = 'https://kbdjwnfpgwzbxskiaddg.supabase.co/functions/v1/owner-site-statement-checklist';
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const failures = {
  configuration: { code: 'CADENCE_CONFIGURATION', error: 'La clé de facturation Cadence est absente, refusée ou révoquée. Vérifiez la configuration serveur.' },
  connection: { code: 'CADENCE_CONNECTION', error: 'Erreur de connexion à la checklist Cadence. Réessayez dans quelques instants.' },
  contract: { code: 'CADENCE_INVALID_RESPONSE', error: 'Cadence a renvoyé une checklist non conforme. La liste n’a pas été actualisée.' },
  coverage: { code: 'CADENCE_AGENCY_NOT_COVERED', error: 'Cette agence n’est pas couverte par la clé Cadence configurée.' },
};

type Failure = typeof failures[keyof typeof failures];
type Snapshot = { agency_id: string; checklist: ChecklistRow[]; fetched_at: string };
type Scope = Pick<ChecklistRow, 'agency_id' | 'property_id'>;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' } });
}

async function fetchChecklist(month: string): Promise<{ snapshots: Snapshot[]; failure: Failure | null }> {
  const key = Deno.env.get('OWNER_SITE_PROPERTIES_API_KEY')?.trim();
  if (!key) {
    console.warn('[cadence-billing-checklist] Shared Cadence secret missing', { month });
    return { snapshots: [], failure: failures.configuration };
  }
  const url = new URL(endpoint);
  url.searchParams.set('month', month);
  let upstream: Response;
  try {
    upstream = await fetch(url, {
      method: 'GET', headers: { 'x-api-key': key, Accept: 'application/json' },
      redirect: 'error', signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    console.warn('[cadence-billing-checklist] Cadence request failed', { month, errorType: error instanceof Error ? error.name : 'Unknown' });
    return { snapshots: [], failure: failures.connection };
  }
  console.info('[cadence-billing-checklist] Cadence HTTP response', { month, status: upstream.status });
  if (!upstream.ok) {
    return { snapshots: [], failure: upstream.status === 401 ? failures.configuration : failures.connection };
  }
  try {
    const agencies = parseChecklist(await upstream.json(), month);
    const fetched_at = new Date().toISOString();
    const snapshots = [...agencies].map(([agency_id, checklist]) => ({ agency_id, checklist, fetched_at }));
    console.info('[cadence-billing-checklist] Cadence coverage before filtering', {
      month, agencies: snapshots.map(({ agency_id, checklist }) => ({ agency_id, rows: checklist.length })),
    });
    return { snapshots, failure: null };
  } catch {
    console.warn('[cadence-billing-checklist] Cadence checklist contract rejected', { month });
    return { snapshots: [], failure: failures.contract };
  }
}

serve(async request => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (request.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);
  const token = request.headers.get('Authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if (!token) return json({ error: 'Authentification requise.' }, 401);

  try {
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: { user }, error: authError } = await db.auth.getUser(token);
    if (authError || !user) return json({ error: 'Session invalide.' }, 401);
    const agentId = user.id;

    async function loadScope() {
      const [properties, agencies] = await Promise.all([
        db.rpc('get_cadence_billing_scope', { p_agent_id: agentId }),
        db.rpc('get_cadence_billing_full_agencies', { p_agent_id: agentId }),
      ]);
      if (properties.error || agencies.error || !Array.isArray(properties.data) || !Array.isArray(agencies.data)) throw new Error('scope-unavailable');
      const propertyScope = properties.data.filter((entry: Scope) => isUuid(entry.agency_id) && isUuid(entry.property_id)) as Scope[];
      const fullAgencies = new Set(agencies.data.filter(isUuid).map(id => id.toLowerCase()));
      const allowedAgencies = new Set([...fullAgencies, ...propertyScope.map(row => row.agency_id.toLowerCase())]);
      return { propertyScope, fullAgencies, allowedAgencies };
    }

    const body = await request.json().catch(() => null);
    const { allowedAgencies } = await loadScope();
    if (!allowedAgencies.size) return json({ error: 'Habilitation de facturation Cadence requise.' }, 403);
    if (body?.action === 'agencies') return json({ agency_ids: [...allowedAgencies].sort() });

    const month = body?.month;
    if (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      return json({ error: 'Indiquez un mois au format AAAA-MM.' }, 400);
    }
    const suppliedAgency: unknown = body?.agency_id;
    if (suppliedAgency !== undefined && !isUuid(suppliedAgency)) return json({ error: 'Sélectionnez une agence Cadence valide.' }, 400);
    const selected = typeof suppliedAgency === 'string' ? suppliedAgency.toLowerCase() : null;
    const forbidden = () => json({ error: 'Vous n’êtes pas habilité à consulter cette agence de facturation.' }, 403);
    if (selected && !allowedAgencies.has(selected)) return forbidden();

    const fresh = await fetchChecklist(month);
    if (fresh.snapshots.length) {
      const { error } = await db.from('cadence_billing_agency_snapshots').upsert(fresh.snapshots.map(snapshot => ({ month, ...snapshot })));
      if (error) console.warn('[cadence-billing-checklist] Snapshot cache write failed', { month });
    }
    const available = new Map(fresh.snapshots.map(snapshot => [snapshot.agency_id, snapshot]));
    const currentScope = await loadScope();
    if (selected && !currentScope.allowedAgencies.has(selected)) return forbidden();
    const requested = selected ? [selected] : [...allowedAgencies].filter(agency => currentScope.allowedAgencies.has(agency));
    if (!requested.length) return forbidden();
    const missing = requested.filter(agency => !available.has(agency));
    const warning = missing.length ? fresh.failure ?? failures.coverage : null;

    if (missing.length) {
      const { data, error } = await db.from('cadence_billing_agency_snapshots').select('agency_id,checklist,fetched_at').eq('month', month).in('agency_id', missing);
      if (error) console.warn('[cadence-billing-checklist] Snapshot cache read failed', { month });
      for (const snapshot of (data ?? []) as Snapshot[]) available.set(snapshot.agency_id, snapshot);

      const legacyMissing = missing.filter(agency => !available.has(agency));
      if (legacyMissing.length) {
        const { data: legacy, error: legacyError } = await db.from('cadence_billing_checklist_cache').select('checklist,fetched_at').eq('month', month).maybeSingle();
        if (legacyError) console.warn('[cadence-billing-checklist] Legacy snapshot read failed', { month });
        if (legacy) {
          for (const agency of legacyMissing) {
            const rows = (legacy.checklist as ChecklistRow[]).filter(row => row.agency_id.toLowerCase() === agency);
            // Legacy snapshots prove coverage only for agencies with at least one saved row.
            if (rows.length) available.set(agency, { agency_id: agency, checklist: rows, fetched_at: legacy.fetched_at });
          }
        }
      }
    }

    const snapshots = requested.map(agency => available.get(agency)).filter((snapshot): snapshot is Snapshot => !!snapshot);
    if (!snapshots.length) return json(warning ?? failures.connection, warning?.code === failures.coverage.code ? 422 : 503);
    const rows = scopeAndSortChecklist(snapshots.flatMap(snapshot => snapshot.checklist), currentScope.propertyScope, currentScope.fullAgencies);
    const counts = new Map<string, number>();
    for (const row of rows) counts.set(row.agency_id.toLowerCase(), (counts.get(row.agency_id.toLowerCase()) ?? 0) + 1);
    console.info('[cadence-billing-checklist] Checklist after filtering', {
      month, warning: warning?.code, agencies: requested.map(agency_id => ({ agency_id, rows: counts.get(agency_id) ?? 0 })),
    });
    const { data: generatedProperties, error: statementError } = await db.rpc('get_cadence_generated_statement_properties', { p_agent_id: agentId, p_month: month });
    const generated = !statementError && Array.isArray(generatedProperties) ? new Set(generatedProperties.map(propertyKey)) : null;
    if (!generated) console.warn('[cadence-billing-checklist] Statement statuses unavailable', { month });
    const checklist = rows.map(row => ({ ...row, statement_generated: generated ? generated.has(propertyKey(row)) : null }));
    return json({ checklist, fetched_at: snapshots.map(snapshot => snapshot.fetched_at).sort()[0], stale: !!warning, warning });
  } catch (error) {
    console.error('[cadence-billing-checklist] Unable to serve checklist', { errorType: error instanceof Error ? error.name : 'Unknown' });
    return json({ error: 'La checklist Cadence ne peut pas être chargée pour le moment.' }, 503);
  }
});
