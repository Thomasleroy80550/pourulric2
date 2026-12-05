import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Méthode non autorisée." }, 405);

  try {
    const jwt = req.headers.get("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
    if (!jwt) return jsonResponse({ error: "Veuillez vous reconnecter." }, 401);

    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
    const { data: { user }, error } = await supabase.auth.getUser(jwt);
    if (error || !user) return jsonResponse({ error: "Veuillez vous reconnecter." }, 401);

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return jsonResponse({ error: "Demande invalide." }, 400);
    }

    let payload;
    if (body.action === "owner-support") {
      const email = user.email?.trim().toLowerCase();
      if (!email) return jsonResponse({ error: "Votre compte n’a pas d’adresse e-mail." }, 400);

      const subject = typeof body.subject === "string" ? body.subject.trim() : "";
      const message = typeof body.message === "string" ? body.message.trim() : "";
      if (!subject || subject.length > 150 || /[\r\n]/.test(subject) || !message || message.length > 10000) {
        return jsonResponse({ error: "Renseignez un objet (150 caractères maximum) et un message (10 000 caractères maximum)." }, 400);
      }

      const name = [user.user_metadata?.first_name, user.user_metadata?.last_name]
        .filter((part): part is string => typeof part === "string")
        .join(" ")
        .trim()
        .slice(0, 150);

      payload = {
        customer_email: email,
        customer_name: name || email,
        subject,
        message,
        source_provider: "app-mobile",
        priority: "medium",
        status: "open",
      };
    } else {
      const { customer_email, customer_name, subject, message, reference, source_provider, priority, status } = body;
      if (!customer_email || !message) {
        return jsonResponse({ error: "customer_email et message sont requis." }, 400);
      }
      payload = { customer_email, customer_name, subject, message, reference, source_provider, priority, status };
    }

    const token = Deno.env.get("PROPRIO_TICKETS_API_TOKEN")?.trim();
    if (!token) {
      console.error("[proprio-ticket-create] Missing PROPRIO_TICKETS_API_TOKEN secret");
      return jsonResponse({ error: "Le service de support est temporairement indisponible." }, 500);
    }

    const externalResponse = await fetch("https://hnvaqfcfjqhjupellfhk.supabase.co/functions/v1/order-ticket-create", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const responsePayload = await externalResponse.json().catch(() => null);
    if (!externalResponse.ok || responsePayload?.ok !== true) {
      console.error("[proprio-ticket-create] External ticket creation failed", { status: externalResponse.status });
      return jsonResponse({ error: "Impossible de créer le ticket pour le moment. Veuillez réessayer." }, 502);
    }

    console.info("[proprio-ticket-create] Ticket created", { userId: user.id, ticketId: responsePayload.ticket_id });
    return jsonResponse(responsePayload);
  } catch (error) {
    console.error("[proprio-ticket-create] Unexpected error", error);
    return jsonResponse({ error: "Impossible de créer le ticket pour le moment. Veuillez réessayer." }, 500);
  }
});
