import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const CODE_TTL = 10 * 60_000;
const VERIFICATION_TTL = 60 * 60_000;
const CONNECTED_ACCOUNT_ID = /^acct_[A-Za-z0-9]+$/;
const OWNER_STAGES = ['cguv_accepted', 'keys_pending_reception', 'keys_retrieved', 'photoshoot_done', 'live'];
const encoder = new TextEncoder();

class RequestError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { ...corsHeaders, 'Cache-Control': 'no-store' } });
}

async function stripeRequest<T>(path: string, key: string, body?: URLSearchParams, idempotencyKey?: string): Promise<T> {
  const headers: Record<string, string> = { Authorization: `Bearer ${key}` };
  if (body) headers['Content-Type'] = 'application/x-www-form-urlencoded';
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: body ? 'POST' : 'GET', headers, body,
  });
  const data = await response.json();
  if (!response.ok) {
    console.error('[stripe-connect-onboarding] Stripe a refusé la requête', {
      status: response.status, code: data.error?.code, requestId: response.headers.get('request-id'),
    });
    if (response.status === 404) {
      throw new RequestError(409, 'Le compte Stripe associé est introuvable. Contactez Hello Keys pour le vérifier.');
    }
    throw new RequestError(502, 'Stripe est temporairement indisponible. Réessayez dans quelques instants.');
  }
  return data;
}

interface StripeAccount {
  id: string;
  metadata?: { hellokeys_user_id?: string };
  details_submitted: boolean;
  payouts_enabled: boolean;
  capabilities?: { transfers?: string };
  requirements?: { currently_due?: string[]; past_due?: string[]; pending_verification?: string[]; disabled_reason?: string | null };
}

function accountStatus(account: StripeAccount) {
  const requirements = account.requirements;
  const reason = requirements?.disabled_reason;
  if (reason?.startsWith('rejected.') || reason === 'listed' || reason === 'platform_paused') return 'restricted';
  if (requirements?.currently_due?.length || requirements?.past_due?.length) return 'action_required';
  if (account.details_submitted && account.payouts_enabled && account.capabilities?.transfers === 'active' && !reason) return 'ready';
  if (requirements?.pending_verification?.length || reason === 'under_review' || reason === 'requirements.pending_verification' || account.capabilities?.transfers === 'pending') return 'pending';
  return account.details_submitted ? 'restricted' : 'action_required';
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);

  try {
    const token = req.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) throw new RequestError(401, 'Reconnectez-vous pour accéder à Stripe.');

    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const db = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: { user }, error: authError } = await db.auth.getUser(token);
    if (authError || !user) throw new RequestError(401, 'Reconnectez-vous pour accéder à Stripe.');

    // Le serveur Auth a vérifié le JWT. Son identifiant de session distingue le propriétaire d’une connexion déléguée.
    const { session_id: sessionId } = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (typeof sessionId !== 'string' || !/^[a-f0-9-]{36}$/i.test(sessionId)) {
      throw new RequestError(401, 'Reconnectez-vous pour accéder à Stripe.');
    }

    const body = await req.json().catch(() => null);
    const action = body?.action;
    if (!['status', 'send_code', 'verify_code', 'session'].includes(action)) {
      throw new RequestError(400, 'Action Stripe non reconnue.');
    }

    const { data: profile, error: profileError } = await db.from('profiles')
      .select('stripe_account_id, role, onboarding_status, is_banned, is_payment_suspended, is_contract_terminated')
      .eq('id', user.id).maybeSingle();
    if (profileError) throw profileError;
    if (!profile || profile.role !== 'user' || !OWNER_STAGES.includes(profile.onboarding_status) ||
        profile.is_banned || profile.is_payment_suspended || profile.is_contract_terminated) {
      throw new RequestError(403, 'La configuration Stripe n’est pas disponible pour ce profil.');
    }

    const stripeKey = Deno.env.get('STRIPE_SECRET_KEY');
    const publishableKey = Deno.env.get('STRIPE_PUBLISHABLE_KEY')?.trim();
    const resendKey = Deno.env.get('RESEND_API_KEY');
    const configured = !!stripeKey && !!publishableKey && !!resendKey && (
      (/^(sk|rk)_live_/.test(stripeKey) && publishableKey.startsWith('pk_live_')) ||
      (/^(sk|rk)_test_/.test(stripeKey) && publishableKey.startsWith('pk_test_'))
    );
    const savedAccountId: string | null = profile.stripe_account_id;
    let accountId = savedAccountId?.trim() || null;
    if (accountId && !CONNECTED_ACCOUNT_ID.test(accountId)) {
      throw new RequestError(409, 'Le compte Stripe associé doit être vérifié par Hello Keys.');
    }

    const { data: verification, error: verificationError } = await db.from('stripe_onboarding_verifications')
      .select('session_id, code_hash, sent_at, attempts, verified_until').eq('user_id', user.id).maybeSingle();
    if (verificationError) throw verificationError;
    const now = Date.now();
    const sentAt = verification ? Date.parse(verification.sent_at) : 0;
    const sameSession = verification?.session_id === sessionId;
    const verified = sameSession && !!verification?.verified_until && Date.parse(verification.verified_until) > now;

    if (action === 'status') {
      let status: 'not_started' | ReturnType<typeof accountStatus> = 'not_started';
      if (accountId) {
        if (!stripeKey) throw new RequestError(503, 'Le statut Stripe est temporairement indisponible.');
        const account = await stripeRequest<StripeAccount>(`accounts/${accountId}`, stripeKey);
        if (account.metadata?.hellokeys_user_id && account.metadata.hellokeys_user_id !== user.id) {
          throw new RequestError(409, 'Le compte Stripe associé doit être vérifié par Hello Keys.');
        }
        status = accountStatus(account);
      }
      return json({
        status, configured,
        publishableKey: verified && configured ? publishableKey : null,
        awaitingCode: sameSession && !!verification?.code_hash && verification.attempts < 5 && now - sentAt < CODE_TTL,
      });
    }

    if (!configured) {
      console.error('[stripe-connect-onboarding] Configuration Stripe ou e-mail incomplète');
      throw new RequestError(503, 'La configuration Stripe est temporairement indisponible. Contactez Hello Keys si le problème persiste.');
    }
    if (!user.email || !user.email_confirmed_at) {
      throw new RequestError(403, 'Une adresse e-mail vérifiée est nécessaire pour configurer Stripe.');
    }

    if (action === 'send_code' || action === 'verify_code') {
      const signingKey = await crypto.subtle.importKey('raw', encoder.encode(serviceKey), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
      const hashCode = async (code: string) => {
        const hash = await crypto.subtle.sign('HMAC', signingKey, encoder.encode(`stripe-connect:${user.id}:${user.email}:${sessionId}:${code}`));
        return btoa(String.fromCharCode(...new Uint8Array(hash)));
      };

      if (action === 'send_code') {
        if (verified) return json({ publishableKey });
        if (now - sentAt < 60_000) throw new RequestError(429, 'Attendez une minute avant de demander un nouveau code.');
        const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, '0');
        const challenge = {
          user_id: user.id, session_id: sessionId, code_hash: await hashCode(code),
          sent_at: new Date(now).toISOString(), attempts: 0, verified_until: null,
        };
        const write = verification
          ? db.from('stripe_onboarding_verifications').update(challenge).eq('user_id', user.id).eq('sent_at', verification.sent_at)
          : db.from('stripe_onboarding_verifications').upsert(challenge, { onConflict: 'user_id', ignoreDuplicates: true });
        const { data: saved, error: writeError } = await write.select('user_id').maybeSingle();
        if (writeError) throw writeError;
        if (!saved) throw new RequestError(429, 'Attendez une minute avant de demander un nouveau code.');

        const delivery = await fetch('https://api.resend.com/emails', {
          method: 'POST', headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            from: 'Hello Keys <noreply@notifications.hellokeys.fr>', to: [user.email],
            subject: 'Votre code de confirmation pour Stripe — Hello Keys',
            text: `Votre code pour configurer les versements Stripe dans votre espace Hello Keys : ${code}.\n\nIl expire dans 10 minutes. Ne communiquez ce code à personne. Si vous n’êtes pas à l’origine de cette demande, ignorez ce message.`,
          }),
        });
        if (!delivery.ok) {
          console.error('[stripe-connect-onboarding] Envoi du code refusé', { status: delivery.status });
          throw new RequestError(502, 'Le code n’a pas pu être envoyé. Réessayez dans une minute.');
        }
        return json({ sent: true });
      }

      if (typeof body.code !== 'string' || !/^\d{6}$/.test(body.code)) throw new RequestError(400, 'Saisissez les six chiffres du code.');
      if (!verification || !sameSession || now - sentAt >= CODE_TTL || verification.attempts >= 5) {
        throw new RequestError(400, 'Ce code a expiré ou ne peut plus être utilisé. Demandez un nouveau code.');
      }
      if (verified) return json({ publishableKey });
      const correct = await hashCode(body.code) === verification.code_hash;
      const { data: checked, error: checkError } = await db.from('stripe_onboarding_verifications')
        .update({
          attempts: verification.attempts + 1,
          ...(correct ? { verified_until: new Date(now + VERIFICATION_TTL).toISOString(), code_hash: '' } : {}),
        })
        .eq('user_id', user.id).eq('sent_at', verification.sent_at).eq('attempts', verification.attempts)
        .select('user_id').maybeSingle();
      if (checkError) throw checkError;
      if (!checked || !correct) throw new RequestError(400, 'Code incorrect. Vérifiez le code ou demandez-en un nouveau.');
      return json({ publishableKey });
    }

    if (!verified) throw new RequestError(403, 'Confirmez de nouveau votre adresse e-mail pour ouvrir Stripe.');

    if (!accountId) {
      const created = await stripeRequest<StripeAccount>('accounts', stripeKey!, new URLSearchParams({
        email: user.email,
        country: 'FR',
        'controller[fees][payer]': 'application',
        'controller[losses][payments]': 'application',
        'controller[stripe_dashboard][type]': 'express',
        'capabilities[transfers][requested]': 'true',
        'metadata[hellokeys_user_id]': user.id,
      }), `hellokeys-connect:${user.id}`);
      if (!CONNECTED_ACCOUNT_ID.test(created.id)) throw new Error('Invalid connected account ID');

      const profileUpdate = db.from('profiles').update({ stripe_account_id: created.id }).eq('id', user.id);
      const { error: linkError } = await (savedAccountId === null
        ? profileUpdate.is('stripe_account_id', null)
        : profileUpdate.eq('stripe_account_id', savedAccountId));
      if (linkError) throw linkError;
    }

    // Relire l’association : une modification dans le back-office peut être intervenue entre-temps.
    const { data: linked, error: linkedError } = await db.from('profiles').select('stripe_account_id').eq('id', user.id).single();
    if (linkedError) throw linkedError;
    accountId = linked.stripe_account_id;
    if (!accountId || !CONNECTED_ACCOUNT_ID.test(accountId)) throw new RequestError(409, 'Le compte Stripe a changé. Actualisez la page et réessayez.');
    const account = await stripeRequest<StripeAccount>(`accounts/${accountId}`, stripeKey!);
    if (account.metadata?.hellokeys_user_id && account.metadata.hellokeys_user_id !== user.id) {
      throw new RequestError(409, 'Le compte Stripe associé doit être vérifié par Hello Keys.');
    }
    const session = await stripeRequest<{ client_secret: string }>('account_sessions', stripeKey!, new URLSearchParams({
      account: accountId,
      'components[account_onboarding][enabled]': 'true',
      'components[account_onboarding][features][external_account_collection]': 'true',
      'components[account_onboarding][features][disable_stripe_user_authentication]': 'false',
    }));
    return json({ clientSecret: session.client_secret });
  } catch (error) {
    if (error instanceof RequestError) return json({ error: error.message }, error.status);
    console.error('[stripe-connect-onboarding] Échec interne', { code: (error as { code?: string })?.code });
    return json({ error: 'Impossible de charger la configuration Stripe. Réessayez dans quelques instants.' }, 500);
  }
});
