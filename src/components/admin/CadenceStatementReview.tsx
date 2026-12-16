import { useId, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TableCell, TableRow } from "@/components/ui/table";
import { readCadenceStatementAmount, toProcessedCadenceStatement, type CadenceStatementAmounts, type CadenceStatementEntry } from "@/lib/cadence-statement";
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
  transferSelection?: { checked: boolean; disabled: boolean; onChange: (checked: boolean) => void };
  onReview: (id: string, amounts: CadenceStatementAmounts) => void;
}

export default function CadenceStatementReviewRow({ entry, disabled, transferSelection, onReview }: ReviewProps) {
  const [open, setOpen] = useState(false);
  const result = toProcessedCadenceStatement(entry);
  const defaults = result.cadence.defaultedAmounts ?? [];
  const money = (value: number, key?: keyof CadenceStatementAmounts) => (
    <>
      {euro.format(value)}
      {key && defaults.includes(key) && <div className="text-muted-foreground">Par défaut</div>}
    </>
  );

  return (
    <>
      <TableRow>
        {transferSelection && <TableCell><Checkbox aria-label={`Inclure ${entry.voyageur} dans le virement`} checked={transferSelection.checked} disabled={transferSelection.disabled} onCheckedChange={checked => transferSelection.onChange(checked === true)} /></TableCell>}
        <TableCell>{entry.portail}</TableCell>
        <TableCell>
          <div className="font-medium">{entry.voyageur}</div>
          <div className="text-muted-foreground">{entry.metadata.property}</div>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            <Badge variant="secondary">{defaults.length ? "Zéros par défaut" : result.cadence.calculatedReceipt ? "Net calculé" : "Renseigné"}</Badge>
            <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => setOpen(true)}>Modifier</Button>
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
        <TableCell className="whitespace-nowrap">{money(result.revenuGenere)}</TableCell>
        <TableCell className="whitespace-nowrap">
          {money(result.montantVerse, 'montantVerse')}
          {result.cadence.calculatedReceipt && <div className="text-muted-foreground">Estimé</div>}
        </TableCell>
        <TableCell className="whitespace-nowrap">{money(result.originalCommissionPlateforme, 'commissionPlateforme')}</TableCell>
        <TableCell className="whitespace-nowrap">{money(result.originalFraisPaiement, 'fraisPaiement')}</TableCell>
        <TableCell className="whitespace-nowrap">{money(result.commissionHelloKeys)}</TableCell>
      </TableRow>
      {open && <ReviewDialog entry={entry} onClose={() => setOpen(false)} onReview={onReview} />}
    </>
  );
}

function ReviewDialog({ entry, onClose, onReview }: { entry: CadenceStatementEntry; onClose: () => void; onReview: ReviewProps["onReview"] }) {
  const prefix = useId();
  const [values, setValues] = useState(() => Object.fromEntries(fields.map(([key]) => [key, String(entry.amounts[key] ?? "")])));
  const [prixSejour, fraisMenage, taxeDeSejour, commissionPlateforme, fraisPaiement, montantVerse] =
    fields.map(([key]) => readCadenceStatementAmount(values[key]));
  const amounts = { prixSejour, fraisMenage, taxeDeSejour, commissionPlateforme, fraisPaiement, montantVerse };
  const result = toProcessedCadenceStatement({ ...entry, amounts });
  const invalidAmount = fields.some(([key]) => values[key].trim() !== "" && amounts[key] === null);
  const receiptLabel = result.cadence.calculatedReceipt ? "Montant versé calculé" : montantVerse === null ? "Montant versé par défaut (non confirmé)" : "Montant versé saisi";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (invalidAmount) return;
    onReview(entry.metadata.id, amounts);
    onClose();
  }

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Modifier les montants du séjour</DialogTitle>
          <DialogDescription>{entry.voyageur} · {entry.portail} · Départ le {entry.depart}. Les champs de frais et de loyer laissés vides valent 0 €. Corrigez-les si vous avez le décompte.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {entry.metadata.reportedTotal != null && (
            <p className="rounded-md border bg-muted/40 p-3 text-sm">
              Total de la réservation communiqué par Cadence : <strong>{euro.format(entry.metadata.reportedTotal)}</strong>.
              <span className="block text-muted-foreground">Ce total ne confirme pas le montant réellement encaissé et n’est pas utilisé à sa place.</span>
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map(([key, label]) => {
              const id = `${prefix}-${key}`;
              const isPayment = key === "montantVerse";
              const usesReceiptDefault = entry.metadata.needsActualReceipt;
              const locked = key === "taxeDeSejour" && entry.metadata.excludesTax;
              const invalid = values[key].trim() !== "" && amounts[key] === null;
              return (
                <div key={key} className={isPayment ? "space-y-1.5 sm:col-span-2" : "space-y-1.5"}>
                  <Label htmlFor={id}>{label} (€)</Label>
                  <Input id={id} inputMode="decimal" value={values[key]} readOnly={locked} maxLength={22}
                    placeholder={isPayment && !usesReceiptDefault ? "Calculé si laissé vide" : "0 par défaut"}
                    aria-invalid={invalid || undefined}
                    onChange={event => setValues({ ...values, [key]: event.target.value })} />
                  {locked && <p className="text-xs text-muted-foreground">Exclue par la règle Airbnb / Booking.</p>}
                  {isPayment && <p className="text-xs text-muted-foreground">{usesReceiptDefault ? "Si le champ reste vide, 0 € est utilisé sans être présenté comme un encaissement confirmé." : "Facultatif : indiquez le montant réel s’il diffère du montant calculé."}</p>}
                  {invalid && <p className="text-xs text-destructive">Saisissez un montant valide.</p>}
                </div>
              );
            })}
          </div>
          <div className="space-y-1 rounded-md bg-muted p-3 text-sm">
            <p>{entry.metadata.ownerStay ? 'Séjour propriétaire : aucune commission Hello Keys.' : `Taux de commission Hello Keys : ${new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 4 }).format(entry.metadata.commissionRate)}.`}</p>
            <p>{receiptLabel} : <strong>{euro.format(result.montantVerse)}</strong>.</p>
            {entry.metadata.stripeFee !== null && <p>Frais Stripe transmis par Cadence : {euro.format(entry.metadata.stripeFee)}.</p>}
            <p className="text-muted-foreground">Si vous saisissez un encaissement réel, utilisez le montant net du décompte avant les retenues Hello Keys. Les frais OTA et de paiement ne seront pas déduits une deuxième fois.</p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Annuler</Button>
            <Button type="submit" disabled={invalidAmount}>Appliquer les montants</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
