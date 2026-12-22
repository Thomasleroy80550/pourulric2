import { supabase } from '@/integrations/supabase/client';
import { getMyStatements } from './statements-api';
import { getUserRooms } from './user-room-api';

export interface HolidayStory {
  homes: string[];
  stays: number;
  /** null quand certains relevés de l'année ne contiennent pas l'information. */
  nights: number | null;
  guests: number | null;
  quote: { text: string; author: string } | null;
}

export const EMPTY_STORY: HolidayStory = { homes: [], stays: 0, nights: null, guests: null, quote: null };

export const EXAMPLE_STORY: HolidayStory = {
  homes: ['La Maison des Dunes'],
  stays: 64,
  nights: 187,
  guests: 211,
  quote: {
    text: 'Nous sommes venus fêter les 80 ans de maman. Toute la famille autour de la grande table, on n’oubliera jamais ce week-end.',
    author: 'Claire',
  },
};

/** En janvier, la carte parle encore de l'année écoulée. */
export function getHolidayYear(): number {
  const now = new Date();
  return now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
}

export const greetingsSeenKey = (userId: string) => `hk-greetings-${getHolidayYear()}-${userId}`;

async function getStays(year: number): Promise<Pick<HolidayStory, 'stays' | 'nights' | 'guests'>> {
  const statements = (await getMyStatements()).filter((s) => s.period.includes(String(year)));
  const sumIfComplete = (key: 'totalNuits' | 'totalVoyageurs') =>
    statements.length > 0 && statements.every((s) => s.totals?.[key] != null)
      ? statements.reduce((sum, s) => sum + Number(s.totals[key]), 0)
      : null;

  return {
    stays: statements.reduce(
      (sum, s) => sum + Number(s.totals?.totalReservations ?? (Array.isArray(s.invoice_data) ? s.invoice_data.length : 0)),
      0,
    ),
    nights: sumIfComplete('totalNuits'),
    guests: sumIfComplete('totalVoyageurs'),
  };
}

/** Lit les avis déjà importés, sans lancer la synchronisation (trop lente à l'ouverture). */
async function getQuote(year: number): Promise<HolidayStory['quote']> {
  const { data, error } = await supabase
    .from('channel_review_display')
    .select('content,reviewer_name,rating,rating_scale')
    .gte('review_date', `${year}-01-01`)
    .lte('review_date', `${year}-12-31`)
    .order('review_date', { ascending: false })
    .limit(200);
  if (error) throw error;

  const candidates = (data ?? [])
    .filter((r) => r.content && r.rating != null && r.rating === r.rating_scale && !r.content.includes('Points négatifs :'))
    .map((r) => ({
      text: String(r.content).replace(/Points positifs : /g, '').trim(),
      author: String(r.reviewer_name ?? '').trim().split(/\s+/)[0] || 'Un de vos voyageurs',
    }))
    .filter((r) => r.text.length >= 40 && r.text.length <= 260);

  return candidates.sort((a, b) => b.text.length - a.text.length)[0] ?? null;
}

export async function getHolidayStory(): Promise<HolidayStory> {
  const year = getHolidayYear();
  const [rooms, stays, quote] = await Promise.allSettled([getUserRooms(), getStays(year), getQuote(year)]);
  return {
    ...EMPTY_STORY,
    ...(stays.status === 'fulfilled' ? stays.value : {}),
    homes: rooms.status === 'fulfilled'
      ? Array.from(new Set(rooms.value.map((r) => r.room_name?.trim()).filter(Boolean)))
      : [],
    quote: quote.status === 'fulfilled' ? quote.value : null,
  };
}
