import { supabase } from '@/integrations/supabase/client';

export interface HolidayStory {
  homes: string[];
  stays: number;
  /** null quand certains relevés de l'année ne contiennent pas l'information. */
  nights: number | null;
  guests: number | null;
  quote: { text: string; author: string } | null;
}

const EMPTY_STORY: HolidayStory = { homes: [], stays: 0, nights: null, guests: null, quote: null };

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

async function getHomes(ownerId: string): Promise<string[]> {
  const { data, error } = await supabase.from('user_rooms').select('room_name').eq('user_id', ownerId);
  if (error) throw error;
  return Array.from(new Set((data ?? []).map((r) => String(r.room_name ?? '').trim()).filter(Boolean)));
}

async function getStays(ownerId: string, year: number): Promise<Pick<HolidayStory, 'stays' | 'nights' | 'guests'>> {
  const { data, error } = await supabase
    .from('invoices')
    .select('totals,invoice_data')
    .eq('user_id', ownerId)
    .like('period', `%${year}%`);
  if (error) throw error;

  const statements = data ?? [];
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

interface ReviewCandidate {
  text: string;
  author: string;
  date: string;
  /** Note ramenée entre 0 et 1. */
  score: number;
}

async function getKrossbookingReviews(ownerId: string): Promise<ReviewCandidate[]> {
  const { data, error } = await supabase
    .from('krossbooking_reviews')
    .select('review_text,rating,cod_channel,review_date,positive:raw->>positive')
    .eq('user_id', ownerId)
    .order('review_date', { ascending: false, nullsFirst: false })
    .limit(1000);
  if (error) throw error;

  return (data ?? []).map((r) => ({
    text: String(r.review_text || r.positive || ''),
    author: '',
    date: String(r.review_date ?? ''),
    score: Number(r.rating ?? 0) / (r.cod_channel === 'AIRBNB' ? 5 : 10),
  }));
}

/** Lit les avis déjà importés, sans lancer la synchronisation (trop lente à l'ouverture). */
async function getCadenceReviews(ownerId: string): Promise<ReviewCandidate[]> {
  const { data: assignments, error: assignmentsError } = await supabase
    .from('channel_property_assignments')
    .select('property_id')
    .eq('client_profile_id', ownerId);
  if (assignmentsError) throw assignmentsError;
  if (!assignments?.length) return [];

  const { data, error } = await supabase
    .from('channel_review_display')
    .select('content,reviewer_name,rating,rating_scale,review_date')
    .in('property_id', assignments.map((a) => a.property_id))
    .order('review_date', { ascending: false, nullsFirst: false })
    .limit(1000);
  if (error) throw error;

  return (data ?? [])
    .filter((r) => !String(r.content ?? '').includes('Points négatifs :'))
    .map((r) => ({
      text: String(r.content ?? '').replace(/Points positifs : /g, ''),
      author: String(r.reviewer_name ?? '').trim().split(/\s+/)[0],
      date: String(r.review_date ?? ''),
      score: r.rating_scale ? Number(r.rating ?? 0) / Number(r.rating_scale) : 0,
    }));
}

const RESERVATIONS = /bémol|dommage|cependant|malheureusement|par contre|toutefois|\bmais\b|\bbut\b|however|unfortunately/i;

/** Plus le rang est élevé, plus l'avis mérite d'être cité ; 0 = jamais. */
function rankReview(review: ReviewCandidate, year: number): number {
  const length = review.text.length;
  if (review.score < 0.8 || length < 15 || length > 400) return 0;
  return 1
    + (review.score >= 1 ? 8 : 0)
    + (RESERVATIONS.test(review.text) ? 0 : 4)
    + (length >= 40 && length <= 260 ? 2 : 0)
    + (review.date.startsWith(String(year)) ? 1 : 0);
}

async function getQuote(ownerId: string, year: number): Promise<HolidayStory['quote']> {
  const sources = await Promise.allSettled([getKrossbookingReviews(ownerId), getCadenceReviews(ownerId)]);
  const best = sources
    .flatMap((s) => (s.status === 'fulfilled' ? s.value : []))
    .map((r) => ({ ...r, text: r.text.replace(/<br\s*\/?>/gi, '\n').trim() }))
    .map((review) => ({ review, rank: rankReview(review, year) }))
    .filter(({ rank }) => rank > 0)
    .sort((a, b) => b.rank - a.rank || b.review.text.length - a.review.text.length)[0]?.review;
  if (!best) return null;

  const month = best.date
    ? new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(new Date(`${best.date.slice(0, 10)}T12:00:00`))
    : '';
  return { text: best.text, author: [best.author || 'Un de vos voyageurs', month].filter(Boolean).join(', ') };
}

export async function getHolidayStory(ownerId: string): Promise<HolidayStory> {
  const year = getHolidayYear();
  const [homes, stays, quote] = await Promise.allSettled([getHomes(ownerId), getStays(ownerId, year), getQuote(ownerId, year)]);
  return {
    ...EMPTY_STORY,
    ...(stays.status === 'fulfilled' ? stays.value : {}),
    homes: homes.status === 'fulfilled' ? homes.value : [],
    quote: quote.status === 'fulfilled' ? quote.value : null,
  };
}
