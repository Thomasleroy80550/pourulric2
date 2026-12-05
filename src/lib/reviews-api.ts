import { supabase } from '@/integrations/supabase/client';
import { format, parseISO, isValid } from 'date-fns';
import { fr } from 'date-fns/locale';
import { getReservationSources, type ReservationSource } from './channel-reservations-api';
import { advanceChannelReviewsSync, startChannelReviewsSync } from './channel-features-api';

export interface Review {
  id: string;
  author: string;
  authorFromBooking: boolean;
  propertyName: string;
  avatar: string;
  rating: number;
  date: string;
  /** Date ISO brute pour les agrégations/graphiques. */
  rawDate: string;
  comment: string;
  source: string;
}

interface ChannelReviewRow {
  property_id: string;
  property_name: string | null;
  agency_id: string;
  environment: string;
  review_id: string;
  channel_id: string | null;
  title: string | null;
  content: string | null;
  reviewer_name: string | null;
  reviewer_from_booking: boolean;
  rating: number | null;
  rating_scale: number | null;
  review_date: string | null;
}

function normalizeRatingToFive(rating: number | null, ratingScale: number | null): number {
  if (rating === null || !Number.isFinite(rating) || rating <= 0) return 0;
  if (ratingScale && ratingScale > 0) return Math.round((rating / ratingScale) * 50) / 10;
  const normalized = rating > 5 ? rating / 2 : rating;
  return Math.round(normalized * 10) / 10;
}

export function formatCadenceReviewDate(value: string | null): string {
  if (value) {
    const parsed = parseISO(value);
    if (isValid(parsed)) return format(parsed, 'd MMMM yyyy', { locale: fr });
  }
  return 'Date non fournie';
}

export function cadenceReviewSource(channelId: string | null): string {
  if (channelId === 'AIR298') return 'AIRBNB';
  if (channelId === 'BOO142') return 'BOOKING';
  return channelId || 'CADENCE';
}

function mapRow(row: ChannelReviewRow): Review {
  return {
    id: JSON.stringify([row.property_id, row.agency_id, row.environment, row.review_id]),
    author: row.reviewer_name || 'Voyageur',
    authorFromBooking: row.reviewer_from_booking,
    propertyName: row.property_name || 'Logement non renseigné',
    avatar: '',
    rating: normalizeRatingToFive(row.rating, row.rating_scale),
    date: formatCadenceReviewDate(row.review_date),
    rawDate: row.review_date ?? '',
    comment: [row.title, row.content].filter(Boolean).join('\n'),
    source: cadenceReviewSource(row.channel_id),
  };
}

async function getAllSources(): Promise<ReservationSource[]> {
  const sources: ReservationSource[] = [];
  let cursor: string | null = null;
  do {
    const page = await getReservationSources(cursor);
    sources.push(...page.sources);
    cursor = page.next_cursor;
  } while (cursor);
  return sources;
}

async function syncSourceReviews(source: ReservationSource): Promise<void> {
  let job = await startChannelReviewsSync(source.id, false, true);
  let guard = 0;
  while (job.status === 'syncing' && !job.restart_required && guard < 100) {
    job = await advanceChannelReviewsSync(job.job_id);
    guard += 1;
  }
}

/** Synchronise les avis Cadence du propriétaire connecté au maximum une fois par 24 h par logement. */
async function syncCurrentOwnerReviews(): Promise<void> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', auth.user.id).maybeSingle();
  if (profile?.role !== 'user') return;

  const sources = await getAllSources();
  for (const source of sources) {
    try {
      await syncSourceReviews(source);
    } catch (error) {
      console.warn('Cadence review synchronization skipped:', error);
    }
  }
}

/** Récupère les avis Cadence persistés côté serveur ; le RLS limite chaque propriétaire à ses logements attribués. */
export async function getReviews(): Promise<Review[]> {
  try {
    await syncCurrentOwnerReviews();
  } catch (error) {
    console.warn('Cadence review synchronization unavailable:', error);
  }

  const PAGE_SIZE = 1000;
  const allRows: ChannelReviewRow[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from('channel_review_display')
      .select('property_id,property_name,agency_id,environment,review_id,channel_id,title,content,reviewer_name,reviewer_from_booking,rating,rating_scale,review_date')
      .order('review_date', { ascending: false, nullsFirst: false })
      .order('property_id')
      .order('agency_id')
      .order('environment')
      .order('review_id')
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      console.error('Error fetching reviews from channel_review_display:', error);
      return allRows.map(mapRow);
    }

    const rows = (data ?? []) as ChannelReviewRow[];
    allRows.push(...rows);

    if (rows.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  return allRows.map(mapRow);
}

/** Génère une synthèse des avis via l'Edge Function review-analyzer. */
export async function getReviewSynthesis(reviews: Review[]): Promise<string> {
  const comments = reviews.map((review) => review.comment).filter(Boolean);
  if (comments.length === 0) return '';

  const { data, error } = await supabase.functions.invoke('review-analyzer', {
    body: { comments },
  });

  if (error) {
    console.error('Error fetching synthesis from review-analyzer:', error);
    return '';
  }

  return (data as string) ?? '';
}
