import { supabase } from '@/integrations/supabase/client';

export interface HolidayStory {
  homes: string[];
  stays: number;
  /** null quand certains relevés de l'année ne contiennent pas l'information. */
  nights: number | null;
  guests: number | null;
  quote: HolidayQuote | null;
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

export interface HolidayQuote {
  text: string;
  author: string;
}

interface ReviewCandidate extends HolidayQuote {
  date: string;
  isTopRated: boolean;
}

async function getKrossbookingReviews(ownerId: string): Promise<ReviewCandidate[]> {
  const { data, error } = await supabase
    .from('krossbooking_reviews')
    .select('review_text,rating,cod_channel,review_date,positive:raw->>positive,negative:raw->>negative')
    .eq('user_id', ownerId)
    .in('cod_channel', ['AIRBNB', 'BOOKING', 'HOMEAWAY'])
    .order('review_date', { ascending: false, nullsFirst: false })
    .order('id_review')
    .limit(1000);
  if (error) throw error;

  return (data ?? []).filter((r) => !r.negative?.trim()).map((r) => ({
    text: String(r.review_text || r.positive || ''),
    author: '',
    date: String(r.review_date ?? ''),
    isTopRated: Number(r.rating) === (r.cod_channel === 'AIRBNB' ? 5 : 10),
  }));
}

async function getCadenceReviews(ownerId: string): Promise<ReviewCandidate[]> {
  const { data: assignments, error: assignmentsError } = await supabase
    .from('channel_property_assignments')
    .select('property_id,agency_id,environment')
    .eq('client_profile_id', ownerId);
  if (assignmentsError) throw assignmentsError;

  const reviews = await Promise.all((assignments ?? []).map(async (assignment) => {
    const { data, error } = await supabase
      .from('channel_review_display')
      .select('content,reviewer_name,rating,rating_scale,review_date')
      .match({ property_id: assignment.property_id, agency_id: assignment.agency_id, environment: assignment.environment })
      .order('review_date', { ascending: false, nullsFirst: false })
      .order('review_id')
      .limit(1000);
    if (error) throw error;
    return data ?? [];
  }));

  return reviews.flat()
    .filter((r) => !/points\s+n[ée]gatifs\s*:/i.test(r.content ?? ''))
    .map((r) => ({
      text: String(r.content ?? '').replace(/Points positifs : /g, ''),
      author: String(r.reviewer_name ?? '').trim().split(/\s+/)[0],
      date: String(r.review_date ?? ''),
      isTopRated: Number(r.rating_scale) > 0 && Number(r.rating) === Number(r.rating_scale),
    }));
}

const RESERVATIONS = /bémol|dommage|cependant|malheureusement|par contre|toutefois|\bmais\b|\bbut\b|however|unfortunately/i;

/** Le filtre propose des candidats ; il ne remplace pas la validation humaine. */
export async function getHolidayQuoteSuggestions(ownerId: string, year: number): Promise<HolidayQuote[]> {
  const sources = await Promise.allSettled([getKrossbookingReviews(ownerId), getCadenceReviews(ownerId)]);
  if (sources.every((source) => source.status === 'rejected')) throw new Error('Avis indisponibles');

  const ranked = sources
    .flatMap((source) => source.status === 'fulfilled' ? source.value : [])
    .map((r) => ({ ...r, text: r.text.replace(/<br\s*\/?>/gi, '\n').trim() }))
    .filter((r) => r.isTopRated && r.text.length >= 15 && r.text.length <= 400 && !RESERVATIONS.test(r.text))
    .map((review) => ({ review, rank: (review.date.startsWith(String(year)) ? 2 : 0) + (review.text.length >= 40 && review.text.length <= 260 ? 1 : 0) }))
    .sort((a, b) => b.rank - a.rank || b.review.date.localeCompare(a.review.date));

  const seen = new Set<string>();
  return ranked.filter(({ review }) => {
    if (seen.has(review.text)) return false;
    seen.add(review.text);
    return true;
  }).slice(0, 5).map(({ review }) => {
    const { text } = review;
    const date = new Date(`${review.date.slice(0, 10)}T12:00:00`);
    const month = Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    return { text, author: [review.author || 'Un de vos voyageurs', month].filter(Boolean).join(', ') };
  });
}

async function getApprovedHolidayQuote(ownerId: string, year: number): Promise<HolidayQuote | null> {
  const { data, error } = await supabase.from('holiday_greeting_quotes')
    .select('quote_text,attribution').eq('owner_id', ownerId).eq('year', year).maybeSingle();
  if (error) throw error;
  return data ? { text: data.quote_text, author: data.attribution } : null;
}

export async function setApprovedHolidayQuote(ownerId: string, year: number, quote: HolidayQuote | null): Promise<void> {
  const table = supabase.from('holiday_greeting_quotes');
  const { error } = quote ? await table.upsert({
    owner_id: ownerId, year, quote_text: quote.text, attribution: quote.author,
  }, { onConflict: 'owner_id,year' }) : await table.delete().eq('owner_id', ownerId).eq('year', year);
  if (error) throw error;
}

export async function getHolidayStory(ownerId: string, year: number): Promise<HolidayStory> {
  const [homes, stays, quote] = await Promise.allSettled([getHomes(ownerId), getStays(ownerId, year), getApprovedHolidayQuote(ownerId, year)]);
  return {
    ...EMPTY_STORY,
    ...(stays.status === 'fulfilled' ? stays.value : {}),
    homes: homes.status === 'fulfilled' ? homes.value : [],
    quote: quote.status === 'fulfilled' ? quote.value : null,
  };
}
