import { useEffect, useState } from 'react';
import { MailOpen } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export default function HolidayGreetingsModal({ name, isOpen, onDismiss }: { name: string; isOpen: boolean; onDismiss: () => void }) {
  const [opened, setOpened] = useState(false);
  const [count, setCount] = useState(0);
  const dedication = name ? `Pour ${name}` : 'Pour vous';
  const letters = Array.from(dedication);
  useEffect(() => {
    const length = Array.from(dedication).length;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setCount(length); return; }
    setCount(0);
    let i = 0;
    const timer = window.setInterval(() => { setCount(++i); if (i >= length) window.clearInterval(timer); }, 95);
    return () => window.clearInterval(timer);
  }, [dedication]);
  return <Dialog open={isOpen} onOpenChange={open => { if (!open) onDismiss(); }}>
    <DialogContent className="block max-h-[92dvh] w-[92vw] max-w-lg overflow-y-auto rounded-xl border border-[#b59b64] bg-[#102736] p-2 text-[#f8e9cc] shadow-2xl [&>button]:right-5 [&>button]:top-5">
      <div className="relative isolate overflow-hidden border border-[#c4a36b]/45 bg-[radial-gradient(ellipse_at_top_right,#37565a,transparent_65%)] px-6 pb-8 pt-10 text-center sm:px-10">
        <svg aria-hidden="true" viewBox="0 0 360 100" className="mx-auto h-24 w-full text-[#dfbf7e]" fill="none" stroke="currentColor"><path d="M35 78 Q115 67 180 28 Q247 67 325 78" opacity=".55"/>{[0,1].map(side => <g key={side} transform={side ? 'translate(360 0) scale(-1 1)' : undefined}>{Array.from({length:10},(_,i)=><path key={i} d={`M${50+i*10} ${75-i*3.55} q-8 -1 -15 -13 m15 13 q-6 8 -18 10`} />)}</g>)}<path d="M180 7 L184 23 L199 28 L184 32 L180 49 L176 32 L161 28 L176 23Z" fill="currentColor"/>{[[72,28],[115,13],[249,23],[292,40],[158,74],[211,64]].map(([x,y])=><path key={x} d={`M${x-3} ${y}h6 m-3 -3v6`} className="motion-safe:animate-pulse"/>)}</svg>
        <p className="text-[10px] uppercase tracking-[.32em] text-[#e1c59a]">Correspondance de fin d’année</p>
        <DialogTitle className="my-5 break-words font-serif text-4xl font-normal italic sm:text-5xl"><span className="sr-only">{dedication}</span><span aria-hidden="true">{letters.slice(0,count).join('')}{count < letters.length && '▏'}</span></DialogTitle>
        <div key={String(opened)} className="relative rounded-sm bg-[#fff5df] px-5 py-7 text-[#303a36] shadow-lg motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-700">
          <span aria-hidden="true" className="mx-auto mb-4 grid h-10 w-10 place-items-center rounded-full border-4 border-double border-[#e6b98c] bg-[#913f40] text-xl text-[#ffdfa8] shadow-md">✧</span>
          <h2 className="font-serif text-3xl">{opened ? 'Joyeuses fêtes !' : 'Un mot pour vous'}</h2>
          <DialogDescription className="mx-auto mt-3 max-w-xs text-sm leading-relaxed text-[#55584e]">{opened ? 'Merci pour la confiance que vous nous avez accordée cette année. Nous vous souhaitons des fêtes à votre image, entouré de vos proches, et une nouvelle année pleine de belles surprises.' : 'Avant que l’année ne s’achève, nous avons glissé quelques mots dans cette enveloppe…'}</DialogDescription>
          {opened && <p className="mt-4 font-serif text-lg italic text-[#824849]">Avec toute notre gratitude,<br/>l’équipe Hello Keys</p>}
        </div>
        <Button className="mt-6 rounded-full bg-[#eed8a9] px-6 text-[#172c32] hover:bg-[#fff0ce]" onClick={() => opened ? onDismiss() : setOpened(true)}>{!opened && <MailOpen className="mr-2 h-4 w-4"/>}{opened ? 'Retrouver mon espace' : 'Décacheter ma carte'}</Button>
      </div>
    </DialogContent>
  </Dialog>;
}
