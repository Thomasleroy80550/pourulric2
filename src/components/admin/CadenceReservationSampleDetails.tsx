import { Badge } from "@/components/ui/badge";
import type { CadenceFee, CadenceReservationSample } from "@/lib/channel-reservations-api";

const dateTime = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" });
const origins = new Map([
  ["historical", "Archive importée"],
  ["nextpax", "Synchronisée via NextPax"],
  ["direct", "Site direct"],
]);

function display(value: unknown): string {
  if (value === undefined) return "Non transmis";
  if (value === null) return "Valeur inconnue";
  if (typeof value === "boolean") return value ? "Oui" : "Non";
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

function withCurrency(value: unknown, currency?: string | null) {
  return value != null && currency ? `${display(value)} ${currency}` : display(value);
}

function Fields({ items }: { items: ReadonlyArray<readonly [label: string, apiKey: string, value: unknown]> }) {
  return (
    <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {items.map(([label, key, value]) => (
        <div key={key} className="min-w-0 rounded-md bg-muted/50 p-3">
          <dt className="text-xs text-muted-foreground">{label} <span className="break-all font-mono">({key})</span></dt>
          <dd className="mt-1 break-words text-sm">{display(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

function Fee({ label, apiKey, fee }: { label: string; apiKey: string; fee?: CadenceFee | null }) {
  return (
    <div className="min-w-0 rounded-md bg-muted/50 p-3">
      <dt className="text-xs text-muted-foreground">{label} <span className="break-all font-mono">({apiKey})</span></dt>
      <dd className="mt-1 space-y-1 break-words text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span>{fee == null ? display(fee) : withCurrency(fee.amount, fee.currency)}</span>
          {fee?.provisional === true && <Badge variant="outline">Provisoire</Badge>}
        </div>
        {fee != null && <p className="text-xs text-muted-foreground">Source : {display(fee.source)} · Devise : {display(fee.currency)}</p>}
      </dd>
    </div>
  );
}

const genericGuestNames = new Set(["voyageur", "guest", "client", "unknown", "n/a", "-", "occupant", "propriétaire", "proprietaire"]);

function guestName(value: unknown) {
  if (typeof value !== "string") return null;
  const name = value.trim();
  return name && !genericGuestNames.has(name.toLowerCase()) ? name : null;
}

export default function CadenceReservationSampleDetails({ sample, importedSample }: {
  sample: CadenceReservationSample;
  importedSample?: CadenceReservationSample | null;
}) {
  const reservation = sample.reservation;
  const { payment, source } = reservation;
  const origin = typeof source === "string" ? origins.get(source) ?? source : source;
  const name = guestName(reservation.guest_name);
  const importedName = !sample.imported_at && importedSample && importedSample.reservation.id === reservation.id
    ? guestName(importedSample.reservation.guest_name) : null;

  return (
    <>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{sample.imported_at ? "Copie importée" : "Réponse API en direct"}</Badge>
          <span className="break-all text-sm font-medium">{sample.property_name ?? display(reservation.property_id)}</span>
          <span className="break-all font-mono text-xs text-muted-foreground">{display(reservation.id)}</span>
        </div>
        <p className="break-words text-sm"><span className="font-semibold">Voyageur :</span> {name ?? (sample.imported_at ? "Nom absent de la copie importée" : "Nom non fourni dans la réponse Cadence")}</p>
        {!name && importedName && <p className="break-words text-xs text-muted-foreground">Nom dans la copie importée : {importedName}</p>}
        <p className="text-sm">{display(reservation.platform ?? reservation.channel_id)} · {display(origin)} · {display(reservation.status)} · {display(reservation.check_in)} → {display(reservation.check_out)}</p>
        <p className="text-xs text-muted-foreground">Lecture API : {dateTime.format(new Date(sample.fetched_at))}{sample.imported_at ? ` · Import : ${dateTime.format(new Date(sample.imported_at))}` : " · Non enregistré"}</p>
      </div>
      <div className="space-y-2">
        <h3 className="text-sm font-semibold">Montants du séjour</h3>
        <p className="text-xs text-muted-foreground">Le total connu et le montant suivi par Cadence ne sont pas des encaissements.</p>
        <Fields items={[
          ["Total connu du séjour", "total_amount", withCurrency(reservation.total_amount, reservation.currency)],
          ["Montant du séjour suivi par Cadence", "cadence_stay_amount", reservation.cadence_stay_amount],
          ["Loyer", "rent_amount", reservation.rent_amount],
          ["Ménage", "cleaning_fee", reservation.cleaning_fee],
          ["Taxe de séjour", "tourist_tax", reservation.tourist_tax],
        ]} />
      </div>
      <div className="space-y-2">
        <h3 className="text-sm font-semibold">Commissions et frais de paiement</h3>
        <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <Fee label="Commission plateforme" apiKey="channel_commission" fee={reservation.channel_commission} />
          <Fee label="Frais de paiement plateforme" apiKey="channel_payment_fee" fee={reservation.channel_payment_fee} />
          <Fee label="Frais Stripe" apiKey="stripe_payment_fee" fee={reservation.stripe_payment_fee} />
        </dl>
      </div>
      <div className="space-y-2">
        <h3 className="text-sm font-semibold">Paiement connu</h3>
        <p className="text-xs text-muted-foreground">Le net après frais Stripe n’est pas le reversement propriétaire.</p>
        {payment == null ? <p className="text-sm text-muted-foreground">Paiement : {display(payment)}</p> : (
          <Fields items={[
            ["Statut", "payment.status", payment.status],
            ["Source", "payment.source", payment.source === "historical" ? "Archive : non vérifié par Stripe" : payment.source],
            ["Montant payé connu", "payment.paid_amount", payment.paid_amount],
            ["Net après frais Stripe", "payment.net_amount", payment.net_amount],
          ]} />
        )}
      </div>
      <details className="rounded-md border p-3">
        <summary className="cursor-pointer text-sm font-medium">Identité et détails du séjour</summary>
        <div className="mt-3 space-y-2">
          <Fields items={[
            ["Identifiant de la réservation", "id", reservation.id],
            ["Logement", "property_id", reservation.property_id],
            ["Agence du logement", "agency_id", reservation.agency_id],
            ["Origine", "source", origin],
            ["Plateforme", "platform", reservation.platform],
            ["Code plateforme", "channel_id", reservation.channel_id],
            ["Référence", "reference", reservation.reference],
            ["Nuits", "nights", reservation.nights],
            ["Réservé le", "booked_at", reservation.booked_at],
            ["Dernière modification connue", "updated_at", reservation.updated_at],
            ["Voyageur", "guest_name", reservation.guest_name],
            ["Séjour propriétaire", "owner_stay", reservation.owner_stay],
            ["Adultes", "adults", reservation.adults],
            ["Enfants", "children", reservation.children],
            ["Bébés", "infants", reservation.infants],
            ["Animaux", "pets", reservation.pets],
            ["Devise du séjour", "currency", reservation.currency],
            ["Réservation liée", "related_reservation_id", reservation.related_reservation_id],
          ]} />
          <p className="text-xs text-muted-foreground">Les frais peuvent évoluer sans changement de <code>updated_at</code>. Une réservation directe liée à une ligne NextPax correspond à un seul séjour.</p>
        </div>
      </details>
      <details className="rounded-md border p-3">
        <summary className="cursor-pointer text-sm font-medium">{sample.imported_at ? "Afficher le JSON importé" : "Afficher le JSON brut reçu"}</summary>
        <pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap break-all rounded bg-muted p-3 text-xs">{JSON.stringify(reservation, null, 2)}</pre>
      </details>
    </>
  );
}
