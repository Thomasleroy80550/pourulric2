import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

export interface OrderTicketCreatePayload {
  customer_email: string;
  customer_name: string;
  subject: string;
  message: string;
  reference?: string;
  source_provider?: string;
  priority?: 'low' | 'medium' | 'high';
  status?: 'open' | 'pending' | 'closed';
}

interface OrderTicketCreateResponse {
  ok: boolean;
  ticket_id: string;
  conversation_id: string;
  error?: string;
}

type OwnerSupportTicket = { subject: string; message: string };

export function createExternalOrderTicket(payload: OrderTicketCreatePayload): Promise<OrderTicketCreateResponse> {
  return submitTicket(payload);
}

export function createOwnerSupportTicket(ticket: OwnerSupportTicket): Promise<OrderTicketCreateResponse> {
  return submitTicket({ ...ticket, action: 'owner-support' });
}

async function submitTicket(payload: OrderTicketCreatePayload | (OwnerSupportTicket & { action: 'owner-support' })) {
  const fallback = 'Impossible de créer le ticket pour le moment. Veuillez réessayer.';
  const { data, error } = await supabase.functions.invoke<OrderTicketCreateResponse>('proprio-ticket-create', {
    body: payload,
  });

  if (error instanceof FunctionsHttpError) {
    const details = await error.context.json().catch(() => null);
    throw new Error(typeof details?.error === 'string' ? details.error : fallback);
  }
  if (error || !data?.ok) {
    throw new Error(data?.error || fallback);
  }

  return data;
}
