import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { getHolidayQuoteSuggestions, setApprovedHolidayQuote, type HolidayQuote } from '@/lib/holiday-story';

interface Props {
  ownerId: string;
  year: number;
  approved: HolidayQuote | null;
  onChange: (quote: HolidayQuote | null) => void;
}

export default function HolidayQuoteApproval({ ownerId, year, approved, onChange }: Props) {
  const [suggestions, setSuggestions] = useState<HolidayQuote[]>([]);
  const [selected, setSelected] = useState<HolidayQuote | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (approved) return;
    let active = true;
    setStatus('loading');
    getHolidayQuoteSuggestions(ownerId, year).then(
      (quotes) => {
        if (!active) return;
        setSuggestions(quotes);
        setSelected(null);
        setStatus('ready');
      },
      () => { if (active) setStatus('error'); },
    );
    return () => { active = false; };
  }, [approved, ownerId, year]);

  async function save(quote: HolidayQuote | null) {
    setSaving(true);
    try {
      await setApprovedHolidayQuote(ownerId, year, quote);
      onChange(quote);
      toast.success(quote ? 'Avis validé pour la carte du client.' : 'Avis retiré de la carte du client.');
    } catch {
      toast.error('Impossible de modifier l’avis. Réessaie dans un instant.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-label="Validation de l’avis" className="mx-auto mt-6 max-w-xl space-y-3 rounded-xl border border-[#ffdf9a]/40 bg-[#0b1828] p-4 text-left text-sm">
      <p className="font-semibold text-[#ffdf9a]">{approved ? 'Avis validé · visible par le client' : 'Validation de l’avis · réservé aux admins'}</p>
      {approved ? (
        <Button variant="outline" className="border-[#ffdf9a]/40 bg-transparent text-[#fff4da] hover:bg-[#ffdf9a] hover:text-[#1b2c3f]" disabled={saving} onClick={() => void save(null)}>
          {saving ? 'Retrait…' : 'Retirer l’avis de la carte'}
        </Button>
      ) : (
        <>
          {status === 'loading' && <p role="status">Recherche de suggestions…</p>}
          {status === 'error' && <p role="status">La recherche d’avis a échoué. Le mot de l’équipe reste affiché.</p>}
          {status === 'ready' && (suggestions.length === 0 ? <p>Aucun avis ne remplit les critères. Le mot de l’équipe reste affiché.</p> : (
            <>
              <p>Relis tout le texte. Valide seulement un avis entièrement positif, sans réserve ni remarque négative.</p>
              <fieldset className="max-h-64 space-y-2 overflow-y-auto p-1" disabled={saving}>
                <legend className="sr-only">Avis proposés</legend>
                {suggestions.map((quote) => (
                  <label key={quote.text} className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#ffdf9a]/25 p-3 has-[:checked]:border-[#ffdf9a]">
                    <input type="radio" name="holiday-quote" checked={selected === quote} onChange={() => setSelected(quote)} className="mt-1 shrink-0 accent-[#ffdf9a]" />
                    <span className="min-w-0 whitespace-pre-line break-words">« {quote.text} »<span className="mt-1 block text-[#ffdf9a]">{quote.author}</span></span>
                  </label>
                ))}
              </fieldset>
              <Button className="bg-[#ffdf9a] text-[#1b2c3f] hover:bg-[#fff0cb]" disabled={!selected || saving} onClick={() => { if (selected) void save(selected); }}>
                {saving ? 'Validation…' : 'Valider cet avis pour le client'}
              </Button>
            </>
          ))}
        </>
      )}
    </section>
  );
}
