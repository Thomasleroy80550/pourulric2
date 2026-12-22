import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { EXAMPLE_STORY, getHolidayStory, getHolidayYear, type HolidayStory } from '@/lib/holiday-story';
import HolidayQuoteApproval from './admin/HolidayQuoteApproval';
import './holiday-card.css';

type Scene = 'envelope' | 'home' | 'stays' | 'quote' | 'letter';

interface HolidayGreetingsModalProps {
  name: string;
  clientSince?: string;
  /** null : carte d'exemple. */
  ownerId: string | null;
  isPreview?: boolean;
  isOpen: boolean;
  onDismiss: () => void;
}

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function useCountTo(target: number, duration: number) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (prefersReducedMotion()) { setValue(target); return; }
    const start = performance.now();
    const timer = window.setInterval(() => {
      const progress = Math.min(1, (performance.now() - start) / duration);
      setValue(Math.round(target * progress));
      if (progress === 1) window.clearInterval(timer);
    }, 40);
    return () => window.clearInterval(timer);
  }, [target, duration]);
  return value;
}

function Typed({ text }: { text: string }) {
  const letters = Array.from(text);
  const count = useCountTo(letters.length, letters.length * 70);
  return <>
    <span className="sr-only">{text}</span>
    <span aria-hidden="true">{letters.slice(0, count).join('')}<span className="opacity-0">{letters.slice(count).join('')}</span></span>
  </>;
}

function StayCounter({ stays }: { stays: number }) {
  return <><span className="sr-only">{stays}</span><span aria-hidden="true">{useCountTo(stays, 2600)}</span></>;
}

function formatHomes(homes: string[]) {
  if (homes.length > 3) return `Vos ${homes.length} logements`;
  return homes.length > 1 ? `${homes.slice(0, -1).join(', ')} et ${homes[homes.length - 1]}` : homes[0];
}

function House() {
  return (
    <svg className="hk-house" viewBox="0 0 800 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path d="M-400 210q240-70 480-20t420-10 700 20v120H-400z" fill="#24405a" />
      <g fill="#152a40">
        <path d="M95 235v-62l38-34 38 34v62zM610 240v-70l45-38 45 38v70z" />
        <path d="M225 245l22-75 22 75zM545 248l24-88 24 88zM735 245l20-66 20 66zM35 245l20-66 20 66z" />
      </g>
      <path className="hk-smoke" d="M463 78q-14-18 0-34t0-34" fill="none" stroke="#dfe6ec" strokeWidth="7" strokeLinecap="round" />
      <path d="M452 78h24v58h-24z" fill="#7b3f3b" />
      <path d="M310 158h180v112H310z" fill="#a2574c" />
      <path d="M290 164 400 72l110 92-12 10-98-80-98 80z" fill="#fff8ea" />
      <path d="M322 158 400 94l78 64z" fill="#8c4a42" />
      <g className="hk-window">
        <circle cx="400" cy="133" r="13" />
        <path d="M328 182h36v38h-36zM436 182h36v38h-36z" />
      </g>
      <path d="M346 182v38M328 201h36M454 182v38M436 201h36" stroke="#5c332e" strokeWidth="3" />
      <path className="hk-window" d="M382 202h36v68h-36z" />
      <path className="hk-door" d="M382 202h36v68h-36z" fill="#1f4a4a" />
      <path className="hk-glow" d="M382 268h36l60 32H322z" fill="#ffd98a" />
      <path d="M-400 262q300-24 600 2t420-6 580 8v40H-400z" fill="#eef3f6" />
      <path className="hk-glow" d="M384 262h32l44 38H340z" fill="#ffd98a" />
    </svg>
  );
}

export default function HolidayGreetingsModal({ name, clientSince, ownerId, isPreview = false, isOpen, onDismiss }: HolidayGreetingsModalProps) {
  const [scene, setScene] = useState<Scene>('envelope');
  const [story, setStory] = useState<HolidayStory | null>(ownerId ? null : EXAMPLE_STORY);
  const year = getHolidayYear();
  const sinceYear = Number(clientSince?.slice(0, 4)) || year;

  useEffect(() => {
    if (!ownerId) return;
    let active = true;
    getHolidayStory(ownerId, year).then((result) => { if (active) setStory(result); });
    return () => { active = false; };
  }, [ownerId, year]);

  const scenes: Scene[] = [
    'envelope',
    ...(story?.homes.length ? ['home' as const] : []),
    ...(story && story.stays > 0 ? ['stays' as const] : []),
    'quote',
    'letter',
  ];
  const next = () => scene === 'letter' ? onDismiss() : setScene(scenes[scenes.indexOf(scene) + 1]);
  const showStays = scene === 'stays' || scene === 'quote' || scene === 'letter';
  const heading = 'font-serif font-normal leading-tight tracking-normal text-balance';

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onDismiss(); }}>
      <DialogContent
        aria-describedby={undefined}
        data-scene={scene}
        className="hk-card left-0 top-0 block h-[100dvh] w-screen max-w-none translate-x-0 translate-y-0 overflow-hidden border-0 p-0 text-[#fff4da] sm:rounded-none [&>button]:right-5 [&>button]:top-5 [&>button]:p-2"
      >
        <div className="absolute inset-0" aria-hidden="true">
          {story && showStays && Array.from({ length: story.stays }, (_, i) => (
            <i
              key={i}
              className="hk-light"
              style={{
                left: `${((i + 1) * 75.48776662) % 100}%`,
                top: `${(((i + 1) * 56.9840291) % 100) * 0.68}%`,
                animationDelay: `${(i / story.stays) * 2.6}s`,
              }}
            />
          ))}
          {Array.from({ length: 36 }, (_, i) => (
            <i key={i} className="hk-snow" style={{ left: `${(i * 37) % 100}%`, animationDuration: `${9 + (i % 7)}s`, animationDelay: `-${i * 0.7}s` }} />
          ))}
          {scene !== 'envelope' && <div className="hk-comet" />}
          <House />
        </div>

        <div className="relative flex h-full flex-col overflow-y-auto px-6 text-center">
          <div key={scene} aria-live="polite" className={`hk-scene m-auto w-full max-w-3xl pt-16 ${scene === 'letter' ? 'pb-10' : 'pb-[36vh]'}`}>
            {scene === 'envelope' && <>
              <div className="hk-envelope" aria-hidden="true"><span className="hk-seal">HK</span></div>
              <DialogTitle className={`${heading} mt-8 text-4xl sm:text-6xl`}><Typed text={name ? `${name}, cette lettre est pour vous.` : 'Cette lettre est pour vous.'} /></DialogTitle>
            </>}

            {story && scene === 'home' && <>
              <p className="text-lg text-[#d5e0e8] sm:text-2xl">{story.stays > 0 ? `En ${year}, une lumière est restée allumée ici.` : 'Il y a un endroit qui compte pour vous.'}</p>
              <DialogTitle className={`${heading} mt-5 break-words text-5xl text-[#ffdf9a] sm:text-7xl`}><Typed text={formatHomes(story.homes)} /></DialogTitle>
            </>}

            {story && scene === 'stays' && <>
              <DialogTitle className={heading}>
                <span className="block text-8xl tabular-nums text-[#ffdf9a] sm:text-[10rem] sm:leading-none"><StayCounter stays={story.stays} /></span>
                <span className="mt-3 block text-3xl sm:text-5xl">{story.stays > 1 ? 'séjours chez vous' : 'séjour chez vous'}</span>
              </DialogTitle>
              <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-[#d5e0e8] sm:text-xl">
                Chaque lumière dans ce ciel en est un.
                {!!story.guests && !!story.nights && ` ${story.guests.toLocaleString('fr-FR')} voyageurs, ${story.nights.toLocaleString('fr-FR')} nuits, et autant de souvenirs qui portent votre adresse.`}
              </p>
            </>}

            {story?.quote && scene === 'quote' && <>
              <DialogTitle className="text-lg font-normal tracking-normal text-[#d5e0e8] sm:text-2xl">Et quelqu’un vous a laissé ces mots.</DialogTitle>
              <blockquote className={`mx-auto mt-6 max-w-2xl whitespace-pre-line break-words font-serif leading-snug ${story.quote.text.length > 180 ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-4xl'}`}>« {story.quote.text} »</blockquote>
              <p className="mt-5 text-lg text-[#ffdf9a]">{story.quote.author}</p>
            </>}

            {story && !story.quote && scene === 'quote' && <>
              <DialogTitle className="text-lg font-normal tracking-normal text-[#d5e0e8] sm:text-2xl">Et un mot de notre part.</DialogTitle>
              <p className="mx-auto mt-6 max-w-2xl font-serif text-2xl leading-snug sm:text-4xl sm:leading-snug">{story.stays > 0 ? 'Merci de prendre soin de celles et ceux qui passent votre porte. On ne vous le dit pas assez souvent.' : 'Merci de nous avoir choisis. Nous avons hâte d’écrire la suite avec vous.'}</p>
              <p className="mt-5 text-lg text-[#ffdf9a]">L’équipe Hello Keys</p>
            </>}

            {story && scene === 'letter' && (
              <article className="hk-letter mx-auto max-w-xl px-7 py-10 text-left font-serif text-lg leading-relaxed text-[#3b3128] sm:px-14 sm:py-14 sm:text-xl sm:leading-relaxed">
                <DialogTitle className={`${heading} mb-6 text-4xl text-[#8c3b36] sm:text-5xl`}><Typed text={name ? `${name},` : 'À vous,'} /></DialogTitle>
                <p>Confier ses clés, c’est confier un peu de soi. {sinceYear < year ? `Vous le faites depuis ${sinceYear}, et nous ne l’avons jamais pris à la légère.` : 'Merci de l’avoir fait avec nous cette année.'}</p>
                {story.stays > 0 && <p className="mt-4">Cette année, des gens se sont retrouvés chez vous. Ils y ont dîné tard, dormi longtemps, et sont repartis avec un souvenir. C’est vous qui avez rendu cela possible.</p>}
                <p className="mt-4">Pour ces fêtes, nous vous souhaitons la même chose : une maison chaude, une table bien remplie, et les personnes que vous aimez tout près de vous.</p>
                <p className="mt-6">Merci, du fond du cœur.</p>
                <p className="mt-2 text-2xl italic text-[#8c3b36]">L’équipe Hello Keys</p>
              </article>
            )}

            {isPreview && ownerId && story && scene === 'quote' && (
              <HolidayQuoteApproval
                ownerId={ownerId}
                year={year}
                approved={story.quote}
                onChange={(quote) => setStory((current) => current && { ...current, quote })}
              />
            )}

            <Button onClick={next} disabled={!story} className="mt-8 h-auto rounded-full bg-[#ffdf9a] px-8 py-4 text-base text-[#1b2c3f] hover:bg-[#fff0cb]">
              {!story ? 'Un instant…' : scene === 'envelope' ? 'Ouvrir ma lettre' : scene === 'letter' ? 'Retrouver mon espace' : 'Continuer'}
            </Button>
            {!ownerId && <p className="mt-4 text-sm text-[#d5e0e8]">Carte d’exemple. Pour voir celle d’un client : Gestion des clients, menu « … », « Voir sa carte de vœux ».</p>}
            {isPreview && story && <p className="mt-4 text-sm text-[#d5e0e8]">Aperçu admin · {story.quote ? 'avis de voyageur validé' : 'aucun avis validé · mot de l’équipe à la place'}</p>}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
