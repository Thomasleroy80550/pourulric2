import { useState } from 'react';
import { Gift, Sparkles, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function Index() {
  const [open, setOpen] = useState(false);
  return (
    <main className="grid min-h-screen place-items-center bg-[#102e29] bg-[radial-gradient(ellipse_at_top,_#31564a,_transparent_75%)] px-5 py-12 text-center text-[#fff5dd]">
      <section className="relative isolate w-full max-w-xl overflow-hidden rounded-t-[8rem] rounded-b-3xl border border-[#cfb983]/50 bg-[#163c34] px-6 py-14 shadow-2xl sm:px-14">
        {open && Array.from({ length: 18 }, (_, i) => <Star key={i} aria-hidden="true" size={10 + i % 4 * 3} className="pointer-events-none absolute top-0 -z-10 fill-current text-amber-200/40 motion-reduce:hidden" style={{ left: `${(i * 37) % 100}%`, animation: `snowfall ${2 + i % 3}s ease-in ${i % 5 * .16}s both` }} />)}
        <style>{'@keyframes snowfall { from { transform: translateY(-24px) rotate(0); opacity:0 } 15% { opacity:1 } to { transform: translateY(32rem) rotate(160deg); opacity:0 } }'}</style>
        <Sparkles aria-hidden="true" className="mx-auto mb-6 text-[#e9cb88]" />
        <p className="text-xs uppercase tracking-[.28em] text-[#e9cb88]">À nos chers clients</p>
        <div aria-live="polite" className="my-8">
          <h1 className="font-serif text-5xl leading-tight sm:text-6xl">{open ? 'Joyeuses fêtes de fin d’année !' : 'Un petit cadeau pour vous.'}</h1>
          <p className="mx-auto mt-6 max-w-sm leading-relaxed text-[#e4e9dc]">{open ? 'Merci de nous avoir fait une place dans votre année. Nous vous souhaitons de grandes tablées, des fous rires et du temps avec celles et ceux qui vous sont chers.' : 'Avant de tourner la page de cette année, nous avions envie de vous glisser un petit mot…'}</p>
          {open && <p className="mt-5 font-serif text-xl italic text-[#e9cb88]">Avec toute notre gratitude, l’équipe</p>}
        </div>
        <Button onClick={() => setOpen(!open)} className="h-auto rounded-full bg-[#edd49b] px-7 py-3 text-[#173a31] hover:bg-[#fff0c9]"><Gift aria-hidden="true" className="mr-2 h-4 w-4" />{open ? 'Refermer la carte' : 'Déballer ma carte'}</Button>
      </section>
    </main>
  );
}
