import { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Calculator } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { getCadenceStatementPaymentFees } from "@/lib/cadence-statement";
import type { CadenceFee, CadenceReservationSample } from "@/lib/channel-reservations-api";
import { calculateStatementBalance, calculateStatementReservation } from "@/lib/statement-calculation";

const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const amountLabel = (amount: number) => euros.format(Number(amount.toFixed(2)));

function decimal(value: unknown) {
  if (typeof value === "string") {
    const text = value.trim().replace(",", ".");
    if (!/^-?\d+(\.\d+)?$/.test(text)) return null;
    value = Number(text);
  }
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function isEuro(value: unknown) {
  return typeof value === "string" && value.toUpperCase() === "EUR";
}

function feeValue(fee?: CadenceFee | null) {
  return fee && isEuro(fee.currency) ? decimal(fee.amount) : null;
}

export default function CadenceStatementTest({ sample }: { sample: CadenceReservationSample }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="space-y-3 border-t pt-4">
      <Button type="button" variant="outline" size="sm" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <Calculator className="mr-2 h-4 w-4" />
        {open ? "Fermer le test du relevé" : "Tester le relevé"}
      </Button>
      <div id={id} hidden={!open}>
        {open && <div className="space-y-4 rounded-lg border bg-muted/30 p-4">
          <div>
            <h3 className="font-semibold">Simulation du relevé · un seul séjour</h3>
            <p className="text-sm text-muted-foreground">Aucun enregistrement, envoi de facture ou virement. Les saisies restent dans ce test.</p>
          </div>
          {sample.reservation.status !== "confirmed" ? (
            <Alert><AlertDescription>{sample.reservation.status === "cancelled" ? "Réservation annulée : exclue du relevé." : "Seules les réservations confirmées peuvent être simulées."}</AlertDescription></Alert>
          ) : !isEuro(sample.reservation.currency) ? (
            <Alert><AlertDescription>La devise du séjour doit être confirmée en EUR pour utiliser le calcul du relevé.</AlertDescription></Alert>
          ) : typeof sample.reservation.owner_stay !== "boolean" ? (
            <Alert><AlertDescription>Cadence n’indique pas s’il s’agit d’un séjour propriétaire. Impossible de déterminer la règle de commission.</AlertDescription></Alert>
          ) : (
            <StatementCalculation sample={sample} />
          )}
        </div>}
      </div>
    </div>
  );
}

function StatementCalculation({ sample: { reservation, assignment_id: assignmentId } }: { sample: CadenceReservationSample }) {
  const inputId = useId();
  const { owner_stay: ownerStay, channel_commission: commission, channel_payment_fee: paymentFee } = reservation;
  const channelId = typeof reservation.channel_id === "string" ? reservation.channel_id.toUpperCase() : "";
  const platform = typeof reservation.platform === "string" ? reservation.platform : "";
  const excludesTax = !ownerStay && (/airbnb|booking/i.test(`${platform} ${channelId}`) || channelId === "AIR298" || channelId === "BOO142");
  const { data: profile, isFetching, isError } = useQuery({
    queryKey: ["cadence-statement-commission", assignmentId],
    enabled: Boolean(assignmentId) && !ownerStay,
    retry: false,
    queryFn: async () => {
      if (!assignmentId) return null;
      const { data, error } = await supabase.from("channel_property_assignments")
        .select("profiles!channel_property_assignments_client_profile_id_fkey(commission_rate)")
        .eq("id", assignmentId).maybeSingle<{ profiles: { commission_rate: number | null } | null }>();
      if (error) throw error;
      return data?.profiles ?? null;
    },
  });
  const rate = profile ? Number(((profile.commission_rate || 0.26) * 100).toFixed(8)) : null;
  const { isAbritel, paymentFee: statementPaymentFee, useStripe } = getCadenceStatementPaymentFees(reservation);
  const fields = {
    rent: { label: "Loyer hors ménage et taxe", preset: decimal(reservation.rent_amount), hint: "Cadence" },
    cleaning: { label: "Frais de ménage", preset: decimal(reservation.cleaning_fee), hint: "Cadence" },
    tax: { label: "Taxe de séjour retenue", preset: excludesTax ? 0 : decimal(reservation.tourist_tax), hint: excludesTax ? "Exclue par la règle Airbnb / Booking" : "Cadence" },
    commission: { label: "Commission plateforme", preset: feeValue(commission), hint: commission?.provisional === true ? "Cadence · provisoire" : "Cadence" },
    paymentFee: { label: "Frais de paiement", preset: isAbritel ? statementPaymentFee : feeValue(paymentFee), hint: useStripe ? "Cadence · Stripe" : !isAbritel && paymentFee?.provisional === true ? "Cadence · provisoires" : "Cadence" },
    rate: { label: "Taux Hello Keys (%)", preset: ownerStay ? 0 : rate, hint: ownerStay ? "Séjour propriétaire · sans commission" : profile?.commission_rate ? "Taux du profil propriétaire" : "Taux par défaut du relevé" },
  };
  type Field = keyof typeof fields;
  const [overrides, setOverrides] = useState<Partial<Record<Field, string>>>({});
  const fieldValue = (key: Field) => overrides[key] ?? String(fields[key].preset ?? "");
  const [prixSejour, fraisMenage, taxeDeSejour, commissionPlateforme, fraisPaiement, percent] = [
    decimal(fieldValue("rent")), decimal(fieldValue("cleaning")), decimal(fieldValue("tax")),
    decimal(fieldValue("commission")), decimal(fieldValue("paymentFee")), decimal(fieldValue("rate")),
  ];
  const calculation = prixSejour !== null && fraisMenage !== null && taxeDeSejour !== null && commissionPlateforme !== null && fraisPaiement !== null && percent !== null && percent >= 0 && percent <= 100
    ? calculateStatementReservation({ prixSejour, fraisMenage, taxeDeSejour, commissionPlateforme, fraisPaiement, commissionRate: percent / 100 })
    : null;
  const balance = calculation && fraisMenage !== null && taxeDeSejour !== null
    ? calculateStatementBalance({ ...calculation, fraisMenage, taxeDeSejour, ownerCleaningFee: 0 })
    : null;
  const hasManualValues = Object.keys(overrides).length > 0;
  const hasProvisionalFees = (overrides.commission === undefined && commission?.provisional === true) || (!isAbritel && overrides.paymentFee === undefined && paymentFee?.provisional === true);

  return (
    <>
      <p className="text-sm text-muted-foreground">Les champs sans montant exploitable restent vides. Renseigne-les pour tester une hypothèse ; saisis 0 uniquement si les frais sont nuls.</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {(Object.keys(fields) as Field[]).map(key => {
          const { label, preset, hint } = fields[key];
          const value = fieldValue(key);
          const parsed = decimal(value);
          const locked = (key === "tax" && excludesTax) || (key === "rate" && ownerStay);
          const invalid = value !== "" && (parsed === null || (key === "rate" && (parsed < 0 || parsed > 100)));
          const id = `${inputId}-${key}`;
          return (
            <div className="space-y-1.5" key={key}>
              <Label htmlFor={id}>{label}{key !== "rate" && " (€)"}</Label>
              <Input id={id} inputMode="decimal" value={value} placeholder="Inconnu" maxLength={24} readOnly={locked}
                aria-invalid={invalid || undefined} aria-describedby={`${id}-source`}
                onChange={event => setOverrides({ ...overrides, [key]: event.target.value })} />
              <p id={`${id}-source`} className="text-xs text-muted-foreground">
                {invalid ? (key === "rate" ? "Saisir un taux entre 0 et 100 %." : "Saisir un montant valide.")
                  : overrides[key] !== undefined ? "Saisie manuelle"
                  : preset !== null ? hint
                  : key === "rate" ? (isFetching ? "Lecture du taux propriétaire…" : isError ? "Taux non chargé : saisie manuelle possible" : "Taux propriétaire non disponible")
                  : "Non renseigné en EUR par Cadence"}
              </p>
            </div>
          );
        })}
      </div>
      {hasManualValues && <Button type="button" variant="ghost" size="sm" onClick={() => setOverrides({})}>Effacer les saisies de test</Button>}
      <div className="space-y-2 rounded-md border bg-background p-3" aria-live="polite">
        {calculation && balance ? (
          <>
            <p className="text-sm font-medium">{hasManualValues ? "Résultat avec saisie manuelle" : "Résultat calculé avec les données disponibles"}{hasProvisionalFees && " · frais provisoires"}</p>
            <dl className="divide-y text-sm">
              {([
                ["Chiffre d’affaires reconstitué", calculation.ca],
                ["Montant net estimé après commission OTA et frais de paiement", calculation.montantVerse],
                ["Revenu hors ménage et taxe (base de commission)", calculation.revenuGenere],
                ["Commission Hello Keys", calculation.commissionHelloKeys],
                ["Facture Hello Keys TTC (commission + ménage)", balance.totalFacture],
                ["Solde propriétaire simulé (montant net − facture − taxe)", balance.netToPay],
              ] as const).map(([label, amount], index) => (
                <div key={label} className={`flex items-baseline justify-between gap-4 py-2 ${index === 5 ? "font-semibold" : ""}`}>
                  <dt>{label}</dt><dd className="shrink-0 tabular-nums">{amountLabel(amount)}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : <p className="text-sm text-muted-foreground">Solde non calculable : complète les champs manquants ou invalides.</p>}
      </div>
      <p className="text-xs text-muted-foreground">Ce résultat n’est pas un encaissement vérifié. Seuls les frais renseignés ci-dessus sont déduits ; les ajustements mensuels ne sont pas inclus.</p>
      {reservation.related_reservation_id && <p className="text-xs text-muted-foreground">Ce séjour a une réservation liée : ne pas additionner leurs deux simulations.</p>}
    </>
  );
}
