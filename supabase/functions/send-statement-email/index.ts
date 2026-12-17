import { serve } from "https://deno.land/std@0.190.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0'
import { encode as encodeBase64 } from "https://deno.land/std@0.190.0/encoding/base64.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const MAX_ATTACHMENT_BYTES = 12 * 1024 * 1024; // 12MB max pour la pièce jointe

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Thème email Hello Keys (identique au thème newsletter)
function buildEmailHtml(subject: string, bodyHtml: string): string {
  const brandPrimary = "#255F85";
  const brandPrimaryText = "#FFFFFF";
  const brandLightBg = "#E1F2FF";
  const brandAccentBorder = "#CDE8FF";
  const textColor = "#111827";
  const mutedText = "#6B7280";
  const pageBg = "#F3F4F6";
  const containerBg = "#FFFFFF";
  const fontStack =
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
  const logoUrl = "https://beta.proprietaire.hellokeys.fr/logo.png";

  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(subject)}</title>
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta http-equiv="x-ua-compatible" content="ie=edge" />
  <style>
    @media only screen and (max-width: 620px) {
      .container { width: 100% !important; }
      .content { padding: 16px !important; }
      .header-inner { padding: 16px !important; }
      .logo { width: 110px !important; height: auto !important; }
    }
    a { color: ${brandPrimary}; text-decoration: underline; }
    img { max-width: 100%; border: 0; line-height: 100%; }
    a[data-btn] {
      display: inline-block;
      background: ${brandPrimary};
      color: ${brandPrimaryText} !important;
      text-decoration: none !important;
      padding: 10px 16px;
      border-radius: 8px;
      font-weight: 600;
    }
  </style>
</head>
<body style="margin:0; padding:0; background:${pageBg};">
  <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background:${pageBg};">
    <tr>
      <td align="center" style="padding: 24px 12px;">
        <table role="presentation" class="container" border="0" cellpadding="0" cellspacing="0" width="600" style="width:600px; max-width:600px; background:${containerBg}; border-radius:12px; overflow:hidden; box-shadow:0 1px 4px rgba(0,0,0,0.06); font-family:${fontStack};">
          <!-- Header -->
          <tr>
            <td style="background:${brandLightBg}; color:${brandPrimary};">
              <div class="header-inner" style="padding: 20px 24px;">
                <table role="presentation" width="100%">
                  <tr>
                    <td style="vertical-align: middle;">
                      <img class="logo" src="${logoUrl}" alt="Hello Keys" width="128" style="display:block; border:0; outline:none; text-decoration:none;">
                    </td>
                    <td align="right" style="vertical-align: middle;">
                      <div style="font-size:14px; opacity:0.9; font-weight:600; text-align:right;">${escapeHtml(subject)}</div>
                    </td>
                  </tr>
                </table>
              </div>
            </td>
          </tr>

          <!-- Bande accent -->
          <tr>
            <td style="background:${brandLightBg}; height: 6px; line-height: 6px; font-size: 0;">&nbsp;</td>
          </tr>

          <!-- Body -->
          <tr>
            <td class="content" style="padding: 24px; color:${textColor}; font-size:15px; line-height:1.6;">
              ${bodyHtml}
            </td>
          </tr>

          <!-- Callout -->
          <tr>
            <td style="padding: 0 24px 24px 24px;">
              <table role="presentation" width="100%" style="border:1px solid ${brandAccentBorder}; border-radius:8px; background:#FAFCFF;">
                <tr>
                  <td style="padding:16px; color:${mutedText}; font-size:13px;">
                    Cet email vous est envoyé par Hello Keys. Si vous ne souhaitez plus recevoir ces communications,
                    vous pouvez mettre à jour vos préférences dans votre espace client.
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 20px 24px; color:${mutedText}; font-size:12px; background:${brandLightBg};">
              © ${new Date().getFullYear()} Hello Keys · Tous droits réservés
              <br />
              <span style="color:${mutedText};">Ce message peut contenir des informations confidentielles.</span>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const jsonHeaders = { ...corsHeaders, 'Content-Type': 'application/json' };
    const token = req.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) {
      return new Response(JSON.stringify({ error: 'Authentification requise.' }), { status: 401, headers: jsonHeaders });
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );
    const { data: { user: caller }, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !caller) {
      return new Response(JSON.stringify({ error: 'Authentification requise.' }), { status: 401, headers: jsonHeaders });
    }

    const { data: callerProfile, error: profileError } = await supabaseAdmin
      .from('profiles').select('role').eq('id', caller.id).single();
    if (profileError || callerProfile?.role !== 'admin') {
      return new Response(JSON.stringify({ error: 'Accès réservé aux administrateurs.' }), { status: 403, headers: jsonHeaders });
    }

    const { invoiceId, pdfPath, testEmail } = await req.json();
    if (typeof invoiceId !== 'string' || !invoiceId || typeof pdfPath !== 'string' || !pdfPath ||
        (testEmail !== undefined && (typeof testEmail !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(testEmail)))) {
      return new Response(JSON.stringify({ error: "Identifiant du relevé, chemin PDF ou e-mail de test invalide." }), { status: 400, headers: jsonHeaders });
    }

    // 1. Récupérer les détails de la facture, le profil et le modèle d'e-mail
    const { data: invoice, error: invoiceError } = await supabaseAdmin
      .from('invoices')
      .select('*, profiles:profiles!invoices_user_id_fkey(first_name, last_name)')
      .eq('id', invoiceId)
      .single();

    if (invoiceError) throw invoiceError;
    if (!invoice) throw new Error("Facture non trouvée");
    if (pdfPath !== `${invoice.user_id}/${invoice.id}.pdf`) {
      return new Response(JSON.stringify({ error: "Le fichier PDF ne correspond pas au relevé." }), { status: 400, headers: jsonHeaders });
    }

    const { data: { user }, error: userError } = await supabaseAdmin.auth.admin.getUserById(invoice.user_id);
    if (userError) throw userError;
    if (!user || !user.email) {
      throw new Error(`E-mail de l'utilisateur non trouvé pour user_id: ${invoice.user_id}`);
    }

    // Charger en priorité le système de templates d'événements
    const { data: notifTemplatesSetting } = await supabaseAdmin
      .from('app_settings')
      .select('value')
      .eq('key', 'notification_templates')
      .single();

    // Fallback vers l'ancien template
    const { data: templateSetting } = await supabaseAdmin
      .from('app_settings')
      .select('value')
      .eq('key', 'statement_email_template')
      .single();

    // 2. Générer un lien signé pour le PDF
    const { data: signedUrlData, error: signedUrlError } = await supabaseAdmin.storage
      .from('statements')
      .createSignedUrl(pdfPath, 3600);

    if (signedUrlError) throw signedUrlError;
    if (!signedUrlData || !signedUrlData.signedUrl) throw new Error("Impossible de générer l'URL signée pour le PDF");

    const pdfDownloadUrl = signedUrlData.signedUrl;

    // 3. Préparer le contenu de l'e-mail à partir des données du relevé
    const appUrl = Deno.env.get('APP_BASE_URL') ?? 'https://beta.proprietaire.hellokeys.fr';
    const userName = invoice.profiles?.first_name || 'Client';
    const period = invoice.period;
    const totals = invoice.totals || {};
    const invoiceData: { portail?: string; cadence?: { ownerStay?: boolean }; nuits?: number; ca?: number }[] =
      Array.isArray(invoice.invoice_data) ? invoice.invoice_data : [];
    const ownerStays = invoiceData.filter(row =>
      row?.cadence?.ownerStay === true || (typeof row?.portail === 'string' && /^propri[eé]taire$/i.test(row.portail.trim())));
    const ownerStayCount = ownerStays.length;
    const reservationCount = invoiceData.length - ownerStayCount;
    const ownerNights = ownerStays.reduce((sum, row) => sum + (Number(row.nuits) || 0), 0);
    const totalNuits = invoiceData.reduce((sum, row) => sum + (Number(row?.nuits) || 0), 0);
    const guestNights = totalNuits - ownerNights;
    const totalCA = invoiceData.reduce((sum, row) => sum + (Number(row?.ca) || 0), 0);

    const formatEuro = (value: unknown) =>
      new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(Number(value) || 0);

    const recapRow = (label: string, value: string, bold = false) => `
      <tr>
        <td style="padding: 8px 12px; border-bottom: 1px solid #e5e7eb; color: #374151; ${bold ? 'font-weight: bold;' : ''}">${label}</td>
        <td style="padding: 8px 12px; border-bottom: 1px solid #e5e7eb; text-align: right; color: #111827; ${bold ? 'font-weight: bold;' : ''}">${value}</td>
      </tr>`;

    const totalMontantVerse = Number(totals.totalMontantVerse) || 0;
    const totalTaxeDeSejour = Number(totals.totalTaxeDeSejour) || 0;
    const ownerCleaningFee = Number(totals.ownerCleaningFee) || 0;
    const totalFacture = Number(totals.totalFacture) ||
      ((Number(totals.totalCommission) || 0) + (Number(totals.totalFraisMenage) || 0) + ownerCleaningFee);
    const resultatNet = Number((totalMontantVerse - totalFacture - totalTaxeDeSejour).toFixed(2));
    const isPositiveWithGuests = reservationCount > 0 && resultatNet > 0;

    const defaultTemplate = {
      subject: '🎉 Bravo {{userName}} ! Vos résultats de {{period}} sont arrivés',
      body: `Bonjour {{userName}},\n\nBonne nouvelle : votre relevé pour la période de {{period}} est arrivé, et vos résultats méritent d'être salués ! 👏\n\nVous trouverez le détail complet en pièce jointe de cet email, ainsi que sur votre espace client : {{appUrl}}/finances`,
    };
    const neutralTemplate = {
      subject: 'Votre relevé Hello Keys – {{period}}',
      body: `Bonjour {{userName}},\n\nVotre relevé pour la période de {{period}} est disponible. Vous trouverez le récapitulatif ci-dessous et le relevé complet dans <a href="{{appUrl}}/finances">votre espace client</a>.`,
    };

    const eventTemplates = notifTemplatesSetting?.value?.events ?? [];
    const statementEvent = Array.isArray(eventTemplates)
      ? eventTemplates.find((e: any) => e?.key === 'statement_email' && (e?.sendEmail ?? true))
      : null;

    // Le modèle personnalisé peut être festif : le réserver aux relevés positifs avec voyageurs.
    const effectiveTemplate = !isPositiveWithGuests ? neutralTemplate : statementEvent
      ? { subject: statementEvent.subject ?? defaultTemplate.subject, body: statementEvent.body ?? defaultTemplate.body }
      : (templateSetting?.value || defaultTemplate);

    const recapTitle = isPositiveWithGuests
      ? `Félicitations ${escapeHtml(userName)} !`
      : 'Récapitulatif de votre relevé';
    const recapIntro = isPositiveWithGuests
      ? `Ce mois-ci, votre logement a séduit les voyageurs : <strong>${reservationCount} réservation${reservationCount > 1 ? 's' : ''}</strong> et <strong>${guestNights} nuit${guestNights > 1 ? 's' : ''}</strong>. De très beaux résultats !`
      : [
          reservationCount === 0 && (ownerStayCount > 0
            ? 'Ce relevé ne comprend que des séjours du propriétaire. Aucune réservation de voyageurs n’a été comptabilisée sur cette période.'
            : 'Aucune réservation n’est comptabilisée sur cette période.'),
          resultatNet < 0 && 'Le résultat net est négatif pour cette période. Le détail des montants figure ci-dessous.',
        ].filter(Boolean).join(' ');

    const recapHtml = `
      <div style="margin: 24px 0;">
        <div style="background: linear-gradient(135deg, #E1F2FF 0%, #F0F9FF 100%); border: 1px solid #CDE8FF; border-radius: 12px; padding: 20px 24px; text-align: center; margin-bottom: 20px;">
          ${isPositiveWithGuests ? '<div style="font-size: 22px;">🎉</div>' : ''}
          <div style="font-size: 18px; font-weight: 700; color: #255F85; margin-top: 4px;">${recapTitle}</div>
          ${recapIntro ? `<div style="font-size: 14px; color: #374151; margin-top: 8px;">${recapIntro}</div>` : ''}
          <div style="margin-top: 14px;">
            <div style="font-size: 13px; color: #6B7280;">Votre résultat net ce mois-ci</div>
            <div style="font-size: 28px; font-weight: 800; color: #255F85;">${formatEuro(resultatNet)}</div>
          </div>
          <table role="presentation" width="100%" style="margin-top: 14px; border-collapse: collapse;">
            <tr>
              <td style="width: 34%; text-align: center; padding: 8px; border-right: 1px solid #CDE8FF;">
                <div style="font-size: 12px; color: #6B7280;">Montant versé</div>
                <div style="font-size: 16px; font-weight: 700; color: #111827;">${formatEuro(totalMontantVerse)}</div>
              </td>
              <td style="width: 33%; text-align: center; padding: 8px; border-right: 1px solid #CDE8FF;">
                <div style="font-size: 12px; color: #6B7280;">Facture Hello Keys</div>
                <div style="font-size: 16px; font-weight: 700; color: #111827;">${formatEuro(-totalFacture)}</div>
              </td>
              <td style="width: 33%; text-align: center; padding: 8px;">
                <div style="font-size: 12px; color: #6B7280;">Taxe de séjour à reverser</div>
                <div style="font-size: 16px; font-weight: 700; color: #111827;">${formatEuro(-totalTaxeDeSejour)}</div>
              </td>
            </tr>
          </table>
        </div>

        <h2 style="font-size: 16px; color: #255F85; margin-bottom: 12px;">📊 Détail du relevé — ${escapeHtml(period)}</h2>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px; border: 1px solid #CDE8FF; border-radius: 8px;">
          ${recapRow('Réservations voyageurs', String(reservationCount))}
          ${recapRow('Nuits voyageurs', String(guestNights))}
          ${ownerStayCount > 0 ? recapRow('Séjours du propriétaire', String(ownerStayCount)) : ''}
          ${ownerStayCount > 0 ? recapRow('Nuits en séjour propriétaire', String(ownerNights)) : ''}
          ${recapRow("Chiffre d'affaires", formatEuro(totalCA))}
          ${recapRow('Revenus générés', formatEuro(totals.totalRevenuGenere))}
          ${recapRow('Frais de ménage', formatEuro(totals.totalFraisMenage))}
          ${ownerCleaningFee ? recapRow('Frais de ménage propriétaire', formatEuro(ownerCleaningFee)) : ''}
          ${recapRow('Taxe de séjour', formatEuro(totals.totalTaxeDeSejour))}
          ${recapRow('Commission Hello Keys', formatEuro(totals.totalCommission))}
          ${recapRow('Montant versé', formatEuro(totalMontantVerse))}
          ${recapRow('Facture Hello Keys', formatEuro(-totalFacture))}
          ${recapRow('Taxe de séjour à reverser', formatEuro(-totalTaxeDeSejour))}
          ${recapRow('Votre résultat net', formatEuro(resultatNet), true)}
        </table>
        <p style="font-size: 14px; color: #374151; margin-top: 16px;">
          ${isPositiveWithGuests
            ? "Merci de votre confiance : c'est un plaisir de gérer votre logement au quotidien. Toute l'équipe Hello Keys travaille pour que le mois prochain soit encore meilleur ! 🚀"
            : 'Notre équipe reste à votre disposition si vous avez des questions sur votre relevé.'}
        </p>
      </div>`;

    const vars: Record<string, string> = { userName, period, appUrl, pdfLink: pdfDownloadUrl };
    const replaceVars = (tpl: string, html = false) =>
      tpl.replace(/{{(userName|period|appUrl|pdfLink)}}/g, (_, key) => html ? escapeHtml(vars[key]) : vars[key]);

    const renderedSubject = replaceVars(effectiveTemplate.subject);
    const subject = testEmail ? `[TEST] ${renderedSubject}` : renderedSubject;
    let contentHtml = replaceVars(effectiveTemplate.body, true).replace(/\n/g, '<br>');

    // Insérer le récap : via la variable {{recap}} si présente dans le template, sinon l'ajouter après le corps
    if (contentHtml.includes('{{recap}}')) {
      contentHtml = contentHtml.replace(/{{recap}}/g, () => recapHtml);
    } else {
      contentHtml = `${contentHtml}${recapHtml}`;
    }

    // Bouton de téléchargement du PDF
    contentHtml += `
      <div style="text-align: center; margin: 8px 0 16px 0;">
        <a data-btn href="${escapeHtml(pdfDownloadUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block; background:#255F85; color:#FFFFFF !important; text-decoration:none !important; padding:10px 16px; border-radius:8px; font-weight:600;">📄 Télécharger mon relevé PDF</a>
      </div>`;

    // Appliquer le thème Hello Keys
    const htmlBody = buildEmailHtml(renderedSubject, contentHtml);

    // 4. Télécharger le PDF pour le joindre à l'email
    console.log("[send-statement-email] Téléchargement du PDF pour pièce jointe", { pdfPath });
    let attachments: { filename: string; content: string }[] = [];
    try {
      const { data: pdfBlob, error: downloadError } = await supabaseAdmin.storage
        .from('statements')
        .download(pdfPath);

      if (downloadError || !pdfBlob) {
        console.warn("[send-statement-email] Impossible de télécharger le PDF, envoi sans pièce jointe", { error: downloadError?.message });
      } else {
        const arrayBuffer = await pdfBlob.arrayBuffer();
        if (arrayBuffer.byteLength > MAX_ATTACHMENT_BYTES) {
          console.warn("[send-statement-email] PDF trop volumineux pour être joint", { size: arrayBuffer.byteLength });
        } else {
          const safePeriod = period.replace(/[^a-zA-Z0-9àâäéèêëîïôöùûüç\s-]/g, '').replace(/\s+/g, '-');
          attachments = [{
            filename: `Releve-HelloKeys-${safePeriod}.pdf`,
            content: encodeBase64(new Uint8Array(arrayBuffer)),
          }];
        }
      }
    } catch (e) {
      console.warn("[send-statement-email] Erreur lors de la préparation de la pièce jointe", { error: (e as any)?.message });
    }

    // 5. Envoyer l'e-mail avec la pièce jointe
    const resendApiKey = Deno.env.get('RESEND_API_KEY');
    if (!resendApiKey) throw new Error("RESEND_API_KEY n'est pas configuré.");

    const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${resendApiKey}`,
        },
        body: JSON.stringify({
            from: 'Hello Keys <noreply@notifications.hellokeys.fr>',
            to: [testEmail || user.email],
            subject: subject,
            html: htmlBody,
            ...(attachments.length > 0 ? { attachments } : {}),
        }),
    });

    if (!res.ok) {
        const errorBody = await res.json();
        throw new Error(`Échec de l'envoi de l'e-mail: ${JSON.stringify(errorBody)}`);
    }

    // 6. Créer une notification pour l'utilisateur (si activée via event template ou par défaut)
    // En mode test, on ne notifie pas le client
    const shouldNotify = testEmail ? false : (statementEvent ? (statementEvent.sendNotification ?? true) : true);
    if (shouldNotify) {
      await supabaseAdmin.from('notifications').insert({
        user_id: invoice.user_id,
        message: `Votre relevé pour la période "${period}" vous a été envoyé par email.`,
        link: '/finances'
      })
    }

    return new Response(JSON.stringify({ message: "E-mail envoyé avec succès avec le PDF en pièce jointe", subject, attached: attachments.length > 0 }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })
  } catch (error) {
    console.error("[send-statement-email] Erreur", error)
    return new Response(JSON.stringify({ error: (error as any).message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500,
    })
  }
})
