import { useCallback, useEffect, useState } from 'react';
import { Loader2, Send } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';

export type HolidayEmailTarget = { id: string; name: string } | { id: null };

type Preview = { subject: string; html: string; eligible: number; remaining: number; recipient: string | null };

export default function HolidayEmailDialog({ target, onClose }: { target: HolidayEmailTarget; onClose: () => void }) {
  const navigate = useNavigate();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const targetId = target.id;

  const loadPreview = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setErrorMessage(null);
    setPreview(null);
    const { data, error } = await supabase.functions.invoke<Preview>('enqueue-newsletter', {
      body: { action: 'holiday-preview', targetId }, signal,
    });
    if (signal?.aborted) return;
    if (error || !data) setErrorMessage('Impossible de charger l’aperçu du mail.');
    else setPreview(data);
    setLoading(false);
  }, [targetId]);

  useEffect(() => {
    const controller = new AbortController();
    void loadPreview(controller.signal);
    return () => controller.abort();
  }, [loadPreview]);

  async function confirm() {
    if (!preview?.remaining || sending) return;
    setSending(true);
    setErrorMessage(null);
    const { data, error } = await supabase.functions.invoke<{ queued?: number; audienceChanged?: boolean }>('enqueue-newsletter', {
      body: { action: 'holiday-enqueue', targetId, maxRecipients: preview.remaining },
    });
    setSending(false);
    if (error || !data) {
      setErrorMessage('Impossible de confirmer la mise en file. Recharge l’aperçu pour vérifier l’état de l’envoi.');
      setPreview(null);
      return;
    }
    if (data.audienceChanged) {
      await loadPreview();
      toast.info('La liste des destinataires a changé. Vérifie le nouvel aperçu avant de confirmer.');
      return;
    }
    const queued = data.queued ?? 0;
    if (!queued) {
      toast.info('Aucun nouvel envoi : ces adresses sont déjà en file ou ont reçu le mail.');
    } else {
      toast.success(queued === 1 ? 'Mail de vœux mis en file d’envoi.' : `${queued} mails de vœux mis en file d’envoi.`, {
        action: { label: 'Suivre l’envoi', onClick: () => navigate('/admin/newsletter') },
      });
    }
    onClose();
  }

  const remaining = preview?.remaining ?? 0;
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !sending) onClose(); }}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Envoyer le mail de vœux</DialogTitle>
          <DialogDescription>
            {'name' in target ? `À ${target.name}.` : 'À tous les clients « En ligne », non bannis et non résiliés, indépendamment des filtres de la liste.'}
          </DialogDescription>
        </DialogHeader>
        {loading && <p role="status" className="flex items-center gap-2 py-4 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden="true" /> Préparation de l’aperçu…</p>}
        {errorMessage && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 text-sm text-destructive">
          <p>{errorMessage}</p><Button variant="outline" size="sm" onClick={() => void loadPreview()}>Recharger l’aperçu</Button>
        </div>}
        {preview && <div className="space-y-3">
          <div className="space-y-1 rounded-lg border bg-muted/40 p-3 text-sm">
            <p><strong>Objet :</strong> {preview.subject}</p>
            {preview.recipient && <p className="break-all"><strong>Destinataire :</strong> {preview.recipient}</p>}
            <p>{preview.eligible === 0
              ? target.id ? 'Ce client n’est pas éligible à l’envoi ou n’a pas d’adresse e-mail valide.' : 'Aucune adresse e-mail éligible.'
              : `${remaining} ${remaining > 1 ? 'adresses à mettre' : 'adresse à mettre'} en file sur ${preview.eligible} ${preview.eligible > 1 ? 'éligibles' : 'éligible'}.`}</p>
            {preview.eligible > remaining && <p className="text-muted-foreground">Les adresses déjà en attente ou servies cette année sont exclues.</p>}
          </div>
          <iframe title="Aperçu du mail de vœux" sandbox="" srcDoc={preview.html.replace(/ href="[^"]*"/g, '')} className="h-[min(50dvh,34rem)] w-full rounded-lg border bg-[#112235]" />
          <p className="text-xs text-muted-foreground">Après confirmation, le serveur prend en charge l’envoi. Tu peux suivre son état dans Newsletter.</p>
        </div>}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={sending} onClick={onClose}>Fermer</Button>
          <Button type="button" disabled={loading || sending || !remaining} onClick={() => void confirm()}>
            {sending ? <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" /> : <Send className="mr-2 size-4" aria-hidden="true" />}
            {sending ? 'Mise en file…' : 'Confirmer l’envoi'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
