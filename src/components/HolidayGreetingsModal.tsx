import { useState } from 'react';
import { Gift, Sparkles } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export default function HolidayGreetingsModal({ isOpen, onDismiss }: { isOpen: boolean; onDismiss: () => void }) {
  const [unwrapped, setUnwrapped] = useState(false);
  return <Dialog open={isOpen} onOpenChange={open => { if (!open) onDismiss(); }}>
    <DialogContent className="w-[92vw] max-w-md rounded-2xl border-amber-200/40 bg-[#163c34] px-7 py-10 text-center text-amber-50">
      <Sparkles aria-hidden="true" className="mx-auto text-amber-200" />
      <p className="text-xs uppercase tracking-[.25em] text-amber-200">À nos chers clients</p>
      <div aria-live="polite" className="space-y-4"><DialogTitle className="font-serif text-4xl">{unwrapped ? 'Joyeuses fêtes de fin d’année !' : 'Un petit cadeau pour vous.'}</DialogTitle>
      <DialogDescription className="text-base leading-relaxed text-emerald-50">{unwrapped ? 'Merci de nous avoir fait une place dans votre année. Toute l’équipe vous souhaite de grandes tablées, des fous rires et du temps avec celles et ceux qui vous sont chers.' : 'Avant de tourner la page de cette année, nous avions envie de vous glisser un petit mot…'}</DialogDescription></div>
      <Button className="mx-auto mt-3 rounded-full bg-amber-100 text-emerald-950 hover:bg-amber-200" onClick={() => unwrapped ? onDismiss() : setUnwrapped(true)}>{!unwrapped && <Gift aria-hidden="true" className="mr-2 h-4 w-4" />}{unwrapped ? 'Accéder à mon espace' : 'Déballer ma carte'}</Button>
    </DialogContent>
  </Dialog>;
}
