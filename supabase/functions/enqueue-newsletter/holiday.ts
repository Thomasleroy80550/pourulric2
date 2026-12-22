import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

function holidayEmail(year: number): string {
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Joyeuses fêtes · Hello Keys</title></head>
<body style="margin:0;background:#112235;color:#342b25;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#112235;">
    <tr><td align="center" style="padding:28px 14px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff5e3;border:1px solid #cbac78;">
        <tr><td align="center" style="padding:28px 20px;background:#192e44;color:#ffdf9a;font:700 12px Arial,sans-serif;letter-spacing:3px;">
          ✦ &nbsp; HELLO KEYS &nbsp; · &nbsp; FIN D’ANNÉE ${year}
        </td></tr>
        <tr><td style="padding:28px 26px 30px;font:18px/1.55 Georgia,serif;color:#342b25;">
          <h1 style="margin:0 0 19px;color:#843831;font:italic 37px/1.15 Georgia,serif;">Joyeuses fêtes&nbsp;!</h1>
          <p style="margin:0 0 16px;">Quand vous nous confiez vos clés, vous nous laissez prendre soin d’un lieu qui compte pour vous. Avant que l’année s’achève, on tenait à vous dire merci pour cette confiance.</p>
          <p style="margin:0 0 16px;">Pour les fêtes, on vous souhaite des matinées sans urgence, des conversations qui s’éternisent et un peu plus de temps avec les personnes qui vous sont chères.</p>
          <p style="margin:0;color:#843831;">De tout cœur,<br><em>L’équipe Hello Keys</em></p>
          <p style="margin:24px 0 0;"><a href="https://beta.proprietaire.hellokeys.fr/" style="display:inline-block;background:#ffdf9a;border:1px solid #d8b471;border-radius:30px;color:#1b2c3f;padding:11px 19px;text-decoration:none;font:700 14px Arial,sans-serif;">Accéder à mon espace Hello Keys</a></p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

export async function handleHolidayNewsletter(
  admin: SupabaseClient,
  adminId: string,
  body: Record<string, unknown>,
  headers: Record<string, string>,
): Promise<Response> {
  const target = body.targetId;
  const preview = body.action === "holiday-preview";
  const maxRecipients = body.maxRecipients;
  const validTarget = target === null || (typeof target === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(target));
  if (!validTarget || (!preview && (typeof maxRecipients !== "number" || !Number.isSafeInteger(maxRecipients) || maxRecipients < 1))) {
    return new Response(JSON.stringify({ error: "Destinataires ou confirmation invalides." }), { status: 400, headers });
  }

  const now = new Date();
  const dateParts = new Intl.DateTimeFormat("en", { timeZone: "Europe/Paris", year: "numeric", month: "numeric" }).formatToParts(now);
  const year = Number(dateParts.find((part) => part.type === "year")?.value) - (dateParts.find((part) => part.type === "month")?.value === "1" ? 1 : 0);
  const { data, error } = await admin.rpc("queue_holiday_greetings", {
    p_year: year,
    p_subject: "Joyeuses fêtes de la part de Hello Keys ✨",
    p_html: holidayEmail(year),
    p_admin: adminId,
    p_target: target,
    p_preview: preview,
    p_max_recipients: preview ? null : maxRecipients,
  });

  if (error) {
    if (error.code === "42501") {
      return new Response(JSON.stringify({ error: "Action réservée aux administrateurs actifs." }), { status: 403, headers });
    }
    console.error("[enqueue-newsletter] holiday queue failed", { code: error.code });
    return new Response(JSON.stringify({ error: "Impossible de préparer le mail de vœux." }), { status: 500, headers });
  }

  if (!preview && data.queued > 0) {
    console.log("[enqueue-newsletter] holiday messages queued", { year, mode: target === null ? "all" : "one", queued: data.queued });
  }
  return new Response(JSON.stringify(data), { status: 200, headers });
}
