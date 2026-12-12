import { useEffect, useRef, useState } from 'react';
import { loadConnectAndInitialize } from '@stripe/connect-js/pure';
import { Loader2 } from 'lucide-react';

interface StripeOnboardingFormProps {
  publishableKey: string;
  fetchClientSecret: () => Promise<string>;
  onExit: () => void;
  onError: (message: string) => void;
}

export function StripeOnboardingForm({ publishableKey, fetchClientSecret, onExit, onError }: StripeOnboardingFormProps) {
  const container = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    let sessionError: string | undefined;
    const timeout = window.setTimeout(() => {
      onError(sessionError || 'Le formulaire Stripe ne s’est pas chargé. Vérifiez votre connexion et les bloqueurs de contenu, puis réessayez.');
    }, 30_000);
    const stripe = loadConnectAndInitialize({
      publishableKey,
      fetchClientSecret: async () => {
        try {
          return await fetchClientSecret();
        } catch (error) {
          sessionError = (error as Error).message;
          if (mounted) onError(sessionError);
          throw error;
        }
      },
      locale: 'fr-FR',
      appearance: { variables: { colorPrimary: '#255f85', borderRadius: '8px' } },
    });
    const form = stripe.create('account-onboarding');
    form.setOnLoaderStart(() => {
      if (!mounted) return;
      window.clearTimeout(timeout);
      setLoading(false);
    });
    form.setOnLoadError(() => {
      if (mounted) onError(sessionError || 'Stripe n’a pas pu ouvrir le formulaire. Vérifiez que votre navigateur autorise les fenêtres de Stripe, puis réessayez.');
    });
    form.setOnExit(() => { if (mounted) onExit(); });
    container.current?.appendChild(form);

    return () => {
      mounted = false;
      window.clearTimeout(timeout);
      form.remove();
      void stripe.logout().catch(() => {});
    };
  }, [publishableKey, fetchClientSecret, onExit, onError]);

  return (
    <div className="space-y-3">
      {loading && <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Ouverture du formulaire Stripe…</p>}
      <div ref={container} className="min-w-0" />
    </div>
  );
}
