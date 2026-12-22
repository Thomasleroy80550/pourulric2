import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import './holiday-card.css';

export default function HolidayGreetingsModal({ name, isOpen, onDismiss }: { name: string; isOpen: boolean; onDismiss: () => void }) {
  const [opened, setOpened] = useState(false);
  const [typed, setTyped] = useState('');
  const dedication = name ? `Pour ${name}` : 'Pour vous';
  useEffect(() => {
    if (!opened) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setTyped(dedication); return; }
    const letters = Array.from(dedication);
    let i = 0;
    const timer = window.setInterval(() => { setTyped(letters.slice(0, ++i).join('')); if (i >= letters.length) window.clearInterval(timer); }, 85);
    return () => window.clearInterval(timer);
  }, [opened, dedication]);
  return <Dialog open={isOpen} onOpenChange={open => { if (!open) onDismiss(); }}><DialogContent className="holiday-card block max-h-[92dvh] w-[94vw] max-w-xl overflow-y-auto border-[#8c7656] px-5 py-8 text-center text-[#fff2cd] sm:rounded-3xl sm:px-10" data-unsealed={opened}>
    <p className="text-[10px] uppercase tracking-[.35em] text-[#e8c989]">Hello Keys · Édition des fêtes</p>
    <DialogTitle className="relative mt-5 break-words font-serif text-4xl font-normal italic sm:text-5xl"><span className="sr-only">{opened ? dedication : 'Courrier de minuit'}</span><span aria-hidden="true" className="holiday-ink">{opened ? typed || '\u00a0' : 'Courrier de minuit'}</span></DialogTitle>
    <div className="holiday-stage" aria-hidden="true">
      {Array.from({length:30},(_,i)=><i key={i} className="holiday-star" style={{left:`${(i*37)%99}%`,top:`${(i*23)%72}%`,animationDelay:`-${i*.4}s`}}/>)}
      <div className="holiday-comet" />
      <svg className="holiday-village" viewBox="0 0 400 175" fill="none"><circle cx="310" cy="33" r="21" fill="#ffeac1"/><path d="m0 123 77-82 39 34 59-66 86 89 45-41 94 72v46H0" fill="#586e83"/><path d="m144 44 31-35 31 32-20-9-10 6-9-13z" fill="#e4eef3"/><path d="M0 130q99-55 205-9t195-8v62H0" fill="#becfdc"/>{[24,78,143,209,270,334].map((x,i)=><g key={x} transform={`translate(${x} ${92 + i%2*15})`}><path d="M0 17 21-1l20 18v36H0z" fill={i%2?'#854e48':'#5b596d'}/><path d="m-5 19 26-26 26 25-6 4L21 2 0 23z" fill="#fff6e6"/><path d="M6 25h8v10H6zm20 0h8v10h-8z" fill="#ffda82"/></g>)}<path d="M0 151q87-24 181 0t219-7v31H0" fill="#f7eddf"/>{[9,117,258,390].map(x=><path key={x} transform={`translate(${x} 96)`} d="m0 0-10 20h5l-10 17h7l-12 20h40L8 37h7L5 20h5z" fill="#23494b"/>)}</svg>
      <div className="holiday-envelope"><div className="holiday-flap"/><span className="holiday-seal">✦</span></div>
    </div>
    <div key={String(opened)} className={opened ? 'holiday-letter' : 'relative'}>{opened && <h2 className="font-serif text-3xl italic text-[#805817]">Joyeuses fêtes !</h2>}<DialogDescription className={opened ? 'mt-2 text-sm leading-relaxed text-[#524332]' : 'text-sm italic text-[#f2dfbe]'}>{opened ? 'Que cette fin d’année vous offre le temps d’un long repas, la joie des retrouvailles et quelques matins sans réveil. Merci de nous avoir fait une place dans votre année.' : 'Un petit monde se cache derrière ce sceau…'}</DialogDescription>{opened && <p className="mt-3 font-serif italic text-[#795b31]">De tout cœur, l’équipe Hello Keys</p>}</div>
    <Button className="relative mt-5 rounded-full bg-[#f3dba6] px-7 text-[#30271f] hover:bg-[#fff1c9]" onClick={()=>opened ? onDismiss() : setOpened(true)}>{opened ? 'Retrouver mon espace' : 'Briser le sceau ✦'}</Button>
  </DialogContent></Dialog>;
}
