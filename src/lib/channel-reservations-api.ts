import { supabase } from "@/integrations/supabase/client";
import { ChannelApiError, ChannelAssignment } from "./owner-channel-api";

export interface ReservationSource extends ChannelAssignment {
  profiles: { first_name: string | null; last_name: string | null } | null;
  property_name?: string | null;
  user_rooms?: { id: string; room_id: string; room_name: string } | null;
}
type CadenceAmount = number | string;
export interface CadenceFee extends Record<string, unknown> {
  amount?: CadenceAmount | null;
  currency?: string | null;
  source?: string | null;
  provisional?: boolean | null;
}

interface CadencePayment extends Record<string, unknown> {
  status?: string | null;
  source?: string | null;
  paid_amount?: CadenceAmount | null;
  net_amount?: CadenceAmount | null;
}

export interface CadenceReservationPayload extends Record<string, unknown> {
  id?: string;
  property_id?: string | null;
  agency_id?: string | null;
  source?: string | null;
  platform?: string | null;
  channel_id?: string | null;
  reference?: string | null;
  check_in?: string | null;
  check_out?: string | null;
  booked_at?: string | null;
  updated_at?: string | null;
  status?: string | null;
  guest_name?: string | null;
  owner_stay?: boolean | null;
  nights?: number | null;
  adults?: number | null;
  children?: number | null;
  infants?: number | null;
  pets?: number | null;
  rent_amount?: CadenceAmount | null;
  cleaning_fee?: CadenceAmount | null;
  tourist_tax?: CadenceAmount | null;
  other_fees?: unknown;
  total_amount?: CadenceAmount | null;
  currency?: string | null;
  cadence_stay_amount?: CadenceAmount | null;
  channel_commission?: CadenceFee | null;
  channel_payment_fee?: CadenceFee | null;
  stripe_payment_fee?: CadenceFee | null;
  payment?: CadencePayment | null;
  related_reservation_id?: string | null;
}

export interface ImportedChannelReservation {
  reservation_id: string;
  is_active: boolean;
  updated_at: string;
  channel_reservations: { payload: CadenceReservationPayload; source_fetched_at: string; imported_at: string };
}
export interface ReservationImport {
  id: string;
  imported_at: string;
  fetched_at: string;
  sync_from: string | null;
  sync_to: string | null;
}
export interface ReservationCachePage {
  reservations: ImportedChannelReservation[];
  next_cursor: string | null;
  import: ReservationImport | null;
}
export interface ReservationSyncProgress {
  job_id: string;
  status: "syncing" | "completed";
  pages: number;
  reservation_count: number;
}
export interface CadenceReservationSample {
  fetched_at: string;
  imported_at: string | null;
  reservation: CadenceReservationPayload;
  assignment_id: string | null;
  property_name: string | null;
}
async function request<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("owner-channel-proxy", { body });
  if (error) {
    const response = error.context instanceof Response ? error.context : null;
    const payload = response ? await response.json().catch(() => null) : null;
    throw new ChannelApiError(payload?.error || error.message, response?.status === 429 ? 60 : 0);
  }
  if (data?.error) throw new ChannelApiError(data.error);
  return data as T;
}
export const getCadenceStatementReservations = (assignmentId: string, from: string, to: string) =>
  request<{ agency_id: string | null; reservations: (CadenceReservationPayload & { id: string })[] }>({ action: "reservation_statement", assignment_id: assignmentId, from, to });
export const getCadenceReservationSample = (selection: { from?: string; to?: string; reservation_id?: string }, live = false) =>
  request<{ sample: CadenceReservationSample | null }>({ action: "reservation_sample", ...selection, live });
export const getReservationSources = (cursor: string | null = null, personal = false) =>
  request<{ sources: ReservationSource[]; next_cursor: string | null }>({ action: personal ? "reservation_my_sources" : "reservation_sources", cursor });
export const getImportedChannelReservations = (assignmentId: string, from: string, to: string, includeInactive: boolean, cursor: string | null = null) =>
  request<ReservationCachePage>({ action: "reservation_cache", assignment_id: assignmentId, from, to, include_inactive: includeInactive, cursor });
export const startChannelReservationSync = (assignmentId: string, from: string, to: string, restart = false, automatic = false) =>
  request<ReservationSyncProgress>({ action: "reservation_sync_start", assignment_id: assignmentId, from, to, restart, automatic });
export const advanceChannelReservationSync = (jobId: string) => request<ReservationSyncProgress>({ action: "reservation_sync_page", job_id: jobId });
