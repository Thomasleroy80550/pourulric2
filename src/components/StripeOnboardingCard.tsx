import { useCallback, useEffect, useId, useState, type FormEvent } from 'react';
import { Banknote, Loader2, LockKeyhole, RefreshCw } from 'lucide-react';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { StripeOnboardingForm } from './StripeOnboardingForm';

const statuses = {
  not_started: { label: 'À configurer', message: 'Configurez votre compte Stripe pour recevoir les versements de Hello Keys.' },
  action_required: { label: 'Informations requises', message: 'Stripe attend des informations complémentaires. Vous pouvez reprendre la configuration ici.' },
  pending: { label: 'Vérification en cours', message: 'Stripe examine vos informations. Vous pouvez revenir ici pour vérifier l’état de votre compte.' },
  ready: { label: 'Versements activés', message: 'Votre compte Stripe est prêt à recevoir les versements de Hello Keys.' },
  restricted: { label: 'Versements indisponibles', message: 'Stripe n’autorise pas les versements pour le moment. Contactez Hello Keys pour vérifier la situation.' },
};

type AccountStatus = keyof typeof statuses;
type StatusResponse = { status: AccountStatus; configured: boolean; publishableKey: string | null; awaitingCode: boolean };

async function callStripe<T>(userId: string, action: 'status' | 'send_code' | 'verify_code' | 'session', code?: string): Promise<T> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session || session.user.id !== userId) throw new Error('Reconnectez-vous pour accéder à Stripe.');
  const { data, error } = await supabase.functions.invoke<T>('stripe-connect-onboarding', {
    body: { action, code },
    headers: { Authorization: `Bearer ${session.access_token}` },
  });
  if (error instanceof FunctionsHttpError) {
    const response = await error.context.json().catch(() => null);
    if (typeof response?.error === 'string') throw new Error(response.error);
  }
  if (error || !data) throw new Error('Impossible de joindre le service Stripe. Réessayez dans quelques instants.');
  return data;
}

export function StripeOnboardingCard({ userId }: { userId: string }) {
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [awaitingCode, setAwaitingCode] = useState(false);
  const [publishableKey, setPublishableKey] = useState<string | null>(null);
  const codeId = useId();

  const refresh = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await callStripe<StatusResponse>(userId, 'status');
      setStatus(result);
      setAwaitingCode(result.awaitingCode);
    } catch (error) {
      setStatus(null);
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }, [userId]);

  useEffect(() => { void refresh(); }, [refresh]);

  const requestCode = async () => {
    if (status?.publishableKey) {
      setPublishableKey(status.publishableKey);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await callStripe<{ publishableKey?: string }>(userId, 'send_code');
      if (result.publishableKey) setPublishableKey(result.publishableKey);
      else {
        setCode('');
        setAwaitingCode(true);
      }
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await callStripe<{ publishableKey: string }>(userId, 'verify_code', code);
      setCode('');
      setAwaitingCode(false);
      setPublishableKey(result.publishableKey);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const closeOnboarding = useCallback(() => {
    setPublishableKey(null);
    void refresh();
  }, [refresh]);

  const handleFormError = useCallback((message: string) => {
    setPublishableKey(null);
    setStatus(previous => previous ? { ...previous, publishableKey: null } : null);
    setError(message);
  }, []);

  const fetchClientSecret = useCallback(async () => {
    const { clientSecret } = await callStripe<{ clientSecret: string }>(userId, 'session');
    return clientSecret;
  }, [userId]);

  const canStart = status?.status === 'not_started' || status?.status === 'action_required';
  const copy = status && statuses[status.status];

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg"><Banknote className="h-5 w-5" /> Versements Stripe</CardTitle>
        <CardDescription>Configurez vos versements directement depuis votre espace Hello Keys.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && <Alert variant="destructive" role="alert"><AlertDescription>{error}</AlertDescription></Alert>}
        {publishableKey ? (
          <>
            <p className="flex items-start gap-2 text-sm text-muted-foreground"><LockKeyhole className="mt-0.5 h-4 w-4 shrink-0" /> Vos justificatifs et vos coordonnées bancaires sont saisis directement dans le formulaire sécurisé de Stripe.</p>
            <StripeOnboardingForm
              publishableKey={publishableKey}
              fetchClientSecret={fetchClientSecret}
              onExit={closeOnboarding}
              onError={handleFormError}
            />
            <Button type="button" variant="outline" onClick={closeOnboarding}>Revenir au statut</Button>
          </>
        ) : (
          <>
            {copy && (
              <div aria-live="polite" className="space-y-2">
                <Badge variant={status.status === 'ready' ? 'default' : 'secondary'}>{copy.label}</Badge>
                <p className="text-sm text-muted-foreground">{copy.message}</p>
              </div>
            )}
            {canStart && !status.configured && <p className="text-sm text-muted-foreground">La configuration est temporairement indisponible. Contactez Hello Keys si le problème persiste.</p>}
            {canStart && status.configured && (awaitingCode ? (
              <form onSubmit={verifyCode} className="space-y-3">
                <p className="text-sm text-muted-foreground">Un code a été envoyé à l’adresse associée à votre compte. Il expire au bout de 10 minutes.</p>
                <div className="max-w-56 space-y-1.5">
                  <Label htmlFor={codeId}>Code de confirmation</Label>
                  <Input id={codeId} autoComplete="one-time-code" inputMode="numeric" maxLength={6} value={code} onChange={event => setCode(event.target.value.replace(/\D/g, ''))} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={busy || code.length !== 6}>Vérifier et ouvrir Stripe</Button>
                  <Button type="button" variant="outline" disabled={busy} onClick={requestCode}>Renvoyer un code</Button>
                </div>
              </form>
            ) : (
              <Button type="button" onClick={requestCode} disabled={busy}>
                {status.status === 'not_started' ? 'Configurer mes versements' : 'Reprendre la configuration'}
              </Button>
            ))}
            {busy ? (
              <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Chargement…</p>
            ) : (!canStart || !status.configured) && (
              <Button type="button" variant="outline" onClick={refresh}><RefreshCw className="mr-2 h-4 w-4" /> Actualiser le statut</Button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
