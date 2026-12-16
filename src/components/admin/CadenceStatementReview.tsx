import { useId, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TableCell, TableRow } from "@/components/ui/table";
import { readCadenceStatementAmount, toProcessedCadenceStatement, type CadenceStatementAmounts, type CadenceStatementEntry } from "@/lib/cadence-statement";
import type { cadenceTransferEligibility } from "@/lib/cadence-transfers";
import { statementOccupancyLabels } from "@/lib/statement-occupancy";

const euro = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const fields = [
  ["prixSejour", "Loyer hors ménage et taxe"],
  ["fraisMenage", "Frais de ménage"],
  ["taxeDeSejour", "Taxe de séjour retenue"],
  ["commissionPlateforme", "Commission plateforme"],
  ["fraisPaiement", "Frais de paiement"],
  ["montantVerse", "Montant réellement perçu, avant retenues Hello Keys"],
] as const satisfies ReadonlyArray<readonly [keyof CadenceStatementAmounts, string]>;

interface ReviewProps {
  entry: CadenceStatementEntry;
  disabled: boolean;
  transferSelection?: ReturnType<typeof cadenceTransferEligibility> & { checked: boolean; onChange: (checked: boolean) => void };
  onReview: (id: string, amounts: CadenceStatementAmounts) => void;
}

export default function CadenceStatementReviewRow({ entry, disabled, transferSelection, onReview }: ReviewProps) {
  const [open, setOpen] = useState<"all" | "receipt" | null>(null);
  const reasonId = useId();
  const result = toProcessedCadenceStatement(entry);
  const defaults = result.cadence.defaultedAmounts ?? [];
  const receiptMissing = defaults.includes("montantVerse");
  const sourceLabel = transferSelection?.source === "stripe" ? "Stripe" : "Airbnb";
  const reason = transferSelection?.blockedBy === "owner" ? "Séjour propriétaire"
    : transferSelection?.blockedBy === "receipt" ? `Net ${sourceLabel} à confirmer`
    : transferSelection?.blockedBy === "source" ? `Activez ${sourceLabel} dans le résumé` : null;
  const money = (value: number, key?: keyof CadenceStatementAmounts) => (
    <>
      {euro.format(value)}
      {key && defaults.includes(key) && <div className="text-muted-foreground">Par défaut</div>}
    </>
  );

  return (
    <>
      <TableRow>
        {transferSelection && <TableCell>
          <Checkbox aria-label={`Inclure ${entry.voyageur} dans le virement`} aria-describedby={reason ? reasonId : undefined}
            checked={transferSelection.checked} disabled={disabled || !!transferSelection.blockedBy} onCheckedChange={checked => transferSelection.onChange(checked === true)} />
          {reason && <div id={reasonId} className="mt-1 text-muted-foreground">{reason}</div>}
          {transferSelection.blockedBy === "receipt" && <Button type="button" variant="link" size="sm" className="h-auto whitespace-normal p-0 text-left text-xs" disabled={disabled} onClick={() => setOpen("receipt")}>Saisir le net {sourceLabel}</Button>}
        </TableCell>}
        <TableCell>{entry.portail}</TableCell>
        <TableCell>
          <div className="font-medium">{entry.voyageur}</div>
          <div className="text-muted-foreground">{entry.metadata.property}</div>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            <Badge variant="secondary">{receiptMissing ? "Encaissement manquant" : defaults.length ? "Zéros par défaut" : result.cadence.calculatedReceipt ? "Net calculé" : "Renseigné"}</Badge>
            <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => setOpen("all")}>Modifier</Button>
          </div>
        </TableCell>
        <TableCell className="whitespace-nowrap">
          {entry.arrivee}
          <div className="text-muted-foreground">Départ : {entry.depart}</div>
        </TableCell>
        <TableCell>{entry.nuits}</TableCell>
        <TableCell className="whitespace-nowrap">
          {statementOccupancyLabels(entry.occupancy, entry.voyageurs).map(label => <div key={label}>{label}</div>)}
        </TableCell>
        <TableCell className="whitespace-nowrap">{money(result.prixSejour, 'prixSejour')}</TableCell>
        <TableCell className="whitespace-nowrap">{money(result.fraisMenage, 'fraisMenage')}</TableCell>
        <TableCell className="whitespace-nowrap">{money(result.taxeDeSejour, 'taxeDeSejour')}</TableCell>
        <TableCell className="whitespace-nowrap">{receiptMissing ? "—" : money(result.revenuGenere)}</TableCell>
        <TableCell className="whitespace-nowrap">
          {receiptMissing ? <span className="text-muted-foreground">Non renseigné</span> : money(result.montantVerse)}
          {result.cadence.calculatedReceipt && <div className="text-muted-foreground">Estimé</div>}
          {entry.amounts.montantVerse !== null && entry.amounts.montantVerse === entry.metadata.confirmedStripeNet && <div className="text-muted-foreground">Net Stripe (Cadence)</div>}
        </TableCell>
        <TableCell className="whitespace-nowrap">{money(result.originalCommissionPlateforme, 'commissionPlateforme')}</TableCell>
        <TableCell className="whitespace-nowrap">{money(result.originalFraisPaiement, 'fraisPaiement')}</TableCell>
        <TableCell className="whitespace-nowrap">{receiptMissing ? "—" : money(result.commissionHelloKeys)}</TableCell>
      </TableRow>
      {open && <ReviewDialog entry={entry} receiptSource={open === "receipt" ? sourceLabel : undefined} onClose={() => setOpen(null)} onReview={onReview} />}
    </>
  );
}

function ReviewDialog({ entry, receiptSource, onClose, onReview }: { entry: CadenceStatementEntry; receiptSource?: string; onClose: () => void; onReview: ReviewProps["onReview"] }) {
  const prefix = useId();
  const [values, setValues] = useState(() => Object.fromEntries(fields.map(([key]) => [key, String(entry.amounts[key] ?? "")])));
  const [prixSejour, fraisMenage, taxeDeSejour, commissionPlateforme, fraisPaiement, montantVerse] =
    fields.map(([key]) => readCadenceStatementAmount(values[key]));
  const amounts = { prixSejour, fraisMenage, taxeDeSejour, commissionPlateforme, fraisPaiement, montantVerse };
  const result = toProcessedCadenceStatement({ ...entry, amounts });
  const invalidAmount = fields.some(([key]) => values[key].trim() !== "" && amounts[key] === null);
  const receiptRequired = !!receiptSource || !!entry.metadata.needsActualReceipt;
  const receiptLabel = montantVerse === entry.metadata.confirmedStripeNet ? "Net Stripe transmis par Cadence" : montantVerse !== null ? "Montant versé saisi" : "Montant versé estimé";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (invalidAmount || (receiptSource && montantVerse === null)) return;
    onReview(entry.metadata.id, amounts);
    onClose();
  }

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{receiptSource ? `Saisir le net ${receiptSource}` : "Modifier les montants du séjour"}</DialogTitle>
          <DialogDescription>{entry.voyageur} · {entry.portail} · Départ le {entry.depart}.{!receiptSource && " Les champs de frais et de loyer laissés vides valent 0 €."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {entry.metadata.reportedTotal != null && !receiptSource && (
            <p className="rounded-md border bg-muted/40 p-3 text-sm">
              Total de la réservation communiqué par Cadence : <strong>{euro.format(entry.metadata.reportedTotal)}</strong>.
              <span className="block text-muted-foreground">Ce total ne confirme pas le montant réellement encaissé et n’est pas utilisé à sa place.</span>
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.filter(([key]) => !receiptSource || key === "montantVerse").map(([key, label]) => {
              const id = `${prefix}-${key}`;
              const isPayment = key === "montantVerse";
              const locked = key === "taxeDeSejour" && entry.metadata.excludesTax;
              const invalid = values[key].trim() !== "" && amounts[key] === null;
              return (
                <div key={key} className={isPayment ? "space-y-1.5 sm:col-span-2" : "space-y-1.5"}>
                  <Label htmlFor={id}>{label} (€)</Label>
                  <Input id={id} inputMode="decimal" value={values[key]} readOnly={locked} maxLength={22}
                    required={isPayment && !!receiptSource}
                    placeholder={isPayment ? (receiptRequired ? "Net du décompte" : "Estimé si laissé vide") : "0 par défaut"}
                    aria-invalid={invalid || undefined}
                    onChange={event => setValues({ ...values, [key]: event.target.value })} />
                  {locked && <p className="text-xs text-muted-foreground">Exclue par la règle Airbnb / Booking.</p>}
                  {isPayment && <p className="text-xs text-muted-foreground">Saisissez le net du décompte, sans retirer la facture Hello Keys. Les frais de plateforme et de paiement ne seront pas déduits une deuxième fois.</p>}
                  {invalid && <p className="text-xs text-destructive">Saisissez un montant valide.</p>}
                </div>
              );
            })}
          </div>
          <div className="space-y-1 rounded-md bg-muted p-3 text-sm">
            <p>{entry.metadata.ownerStay ? 'Séjour propriétaire : aucune commission Hello Keys.' : `Taux de commission Hello Keys : ${new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 4 }).format(entry.metadata.commissionRate)}.`}</p>
            {receiptRequired && montantVerse === null ? <p>Encaissement non renseigné.</p> : <p>{receiptLabel} : <strong>{euro.format(result.montantVerse)}</strong>.</p>}
            {entry.metadata.stripeFee !== null && <p>Frais Stripe transmis par Cadence : {euro.format(entry.metadata.stripeFee)}.</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Annuler</Button>
            <Button type="submit" disabled={invalidAmount || (!!receiptSource && montantVerse === null)}>Appliquer les montants</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
