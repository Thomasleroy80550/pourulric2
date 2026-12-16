import { serve } from 'https://deno.land/std@0.190.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';
import { parseChecklist, propertyKey, scopeAndSortChecklist, type ChecklistRow } from './checklist.ts';

const endpoint = 'https://kbdjwnfpgwzbxskiaddg.supabase.co/functions/v1/owner-site-statement-checklist';
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

type Snapshot = { checklist: ChecklistRow[]; fetched_at: string };

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' } });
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

    async function loadScope() {
      const { data, error } = await db.rpc('get_cadence_billing_scope', { p_agent_id: user!.id });
      if (error || !Array.isArray(data)) throw new Error('scope-unavailable');
      return data;
    }

    const body = await request.json().catch(() => null);
    const month = body?.month;
    if (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      return json({ error: 'Indiquez un mois au format AAAA-MM.' }, 400);
    }
    if (!(await loadScope()).length) return json({ error: 'Habilitation de facturation Cadence requise.' }, 403);

    let snapshot: Snapshot | null;
    let stale = false;
    try {
      const key = Deno.env.get('OWNER_SITE_PROPERTIES_API_KEY')?.trim();
      if (!key) throw new Error('missing-key');
      const url = new URL(endpoint);
      url.searchParams.set('month', month);
      const upstream = await fetch(url, {
        method: 'GET',
        headers: { 'x-api-key': key, Accept: 'application/json' },
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
      });
      if (!upstream.ok) {
        console.warn('[cadence-billing-checklist] Cadence returned an error', { status: upstream.status, month });
        throw new Error('upstream-status');
      }
      const checklist = parseChecklist(await upstream.json(), month);
      snapshot = { checklist, fetched_at: new Date().toISOString() };
      const { error: cacheError } = await db.from('cadence_billing_checklist_cache').upsert({ month, ...snapshot });
      if (cacheError) throw new Error('cache-write-failed');
      console.info('[cadence-billing-checklist] Snapshot refreshed', { month });
    } catch (error) {
      stale = true;
      console.warn('[cadence-billing-checklist] Refresh failed; trying the last snapshot', { month, errorType: error instanceof Error ? error.name : 'Unknown' });
      const { data, error: cacheError } = await db.from('cadence_billing_checklist_cache').select('checklist,fetched_at').eq('month', month).maybeSingle();
      if (cacheError) throw new Error('cache-read-failed');
      snapshot = data;
    }

    const scope = await loadScope();
    if (!scope.length) return json({ error: 'Habilitation de facturation Cadence requise.' }, 403);
    if (!snapshot) return json({ error: 'Cadence est indisponible et aucune liste n’a encore été enregistrée pour ce mois.' }, 503);

    const rows = scopeAndSortChecklist(snapshot.checklist, scope);
    const { data: generatedProperties, error: statementError } = await db.rpc('get_cadence_generated_statement_properties', { p_agent_id: user.id, p_month: month });
    const generated = !statementError && Array.isArray(generatedProperties) ? new Set(generatedProperties.map(propertyKey)) : null;
    if (!generated) console.warn('[cadence-billing-checklist] Statement statuses unavailable', { month });
    const checklist = rows.map(row => ({ ...row, statement_generated: generated ? generated.has(propertyKey(row)) : null }));
    return json({ checklist, fetched_at: snapshot.fetched_at, stale });
  } catch (error) {
    console.error('[cadence-billing-checklist] Unable to serve checklist', { errorType: error instanceof Error ? error.name : 'Unknown' });
    return json({ error: 'La checklist Cadence ne peut pas être chargée pour le moment.' }, 503);
  }
});
