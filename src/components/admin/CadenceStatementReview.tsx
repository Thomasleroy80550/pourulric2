import { useId, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
  ["fraisPaiement", "Frais de paiement plateforme"],
  ["montantVerse", "Montant réellement perçu, avant retenues Hello Keys"],
] as const satisfies ReadonlyArray<readonly [keyof CadenceStatementAmounts, string]>;

interface ReviewProps {
  entry: CadenceStatementEntry;
  disabled: boolean;
  onReview: (id: string, amounts: CadenceStatementAmounts) => void;
}

export default function CadenceStatementReviewRow({ entry, disabled, onReview }: ReviewProps) {
  const [open, setOpen] = useState(false);
  const result = toProcessedCadenceStatement(entry);
  const amounts = entry.amounts;
  const missing = fields.filter(([key]) => amounts[key] === null && (key !== 'montantVerse' || entry.metadata.needsActualReceipt));
  const money = (value: number | null | undefined, emptyLabel = "Montant non renseigné ou non confirmé") => value == null
    ? <span className="text-muted-foreground" aria-label={emptyLabel} title={emptyLabel}>—</span>
    : euro.format(value);

  return (
    <>
      <TableRow>
        <TableCell>{entry.portail}</TableCell>
        <TableCell>
          <div className="font-medium">{entry.voyageur}</div>
          <div className="text-muted-foreground">{entry.metadata.property}</div>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            <Badge variant={result ? "secondary" : "outline"}>{!result ? "À compléter" : result.cadence?.calculatedReceipt ? "Calculé" : "Vérifié"}</Badge>
            <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => setOpen(true)}>
              {result ? "Modifier" : "Compléter les montants"}
            </Button>
          </div>
          {missing.length > 0 && (
            <p className="mt-1 w-48 text-xs text-amber-800 dark:text-amber-300">
              <span className="font-medium">À renseigner : </span>
              {missing.map(([key, label]) => key === 'montantVerse' ? 'Encaissement réel' : label).join(' · ')}
            </p>
          )}
        </TableCell>
        <TableCell className="whitespace-nowrap">
          {entry.arrivee}
          <div className="text-muted-foreground">Départ : {entry.depart}</div>
        </TableCell>
        <TableCell>{entry.nuits}</TableCell>
        <TableCell className="whitespace-nowrap">
          {statementOccupancyLabels(entry.occupancy, entry.voyageurs).map(label => <div key={label}>{label}</div>)}
        </TableCell>
        <TableCell className="whitespace-nowrap">{money(amounts.prixSejour)}</TableCell>
        <TableCell className="whitespace-nowrap">{money(amounts.fraisMenage)}</TableCell>
        <TableCell className="whitespace-nowrap">{money(amounts.taxeDeSejour)}</TableCell>
        <TableCell className="whitespace-nowrap">{money(result?.revenuGenere, "En attente des montants manquants")}</TableCell>
        <TableCell className="whitespace-nowrap">
          {money(result?.montantVerse ?? amounts.montantVerse, entry.metadata.needsActualReceipt ? "Encaissement réel à renseigner" : "En attente des montants manquants")}
          {result?.cadence?.calculatedReceipt && <div className="text-muted-foreground">Calculé</div>}
        </TableCell>
        <TableCell className="whitespace-nowrap">{money(amounts.commissionPlateforme)}</TableCell>
        <TableCell className="whitespace-nowrap">{money(amounts.fraisPaiement)}</TableCell>
        <TableCell className="whitespace-nowrap">{money(result?.commissionHelloKeys, "En attente des montants manquants")}</TableCell>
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

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!result || invalidAmount) return;
    onReview(entry.metadata.id, amounts);
    onClose();
  }

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Modifier les montants du séjour</DialogTitle>
          <DialogDescription>{entry.voyageur} · {entry.portail} · Départ le {entry.depart}. Complétez les montants manquants d’après vos décomptes. Saisissez 0 uniquement si le montant est nul.</DialogDescription>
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
              const paymentRequired = entry.metadata.needsActualReceipt;
              const locked = key === "taxeDeSejour" && entry.metadata.excludesTax;
              const invalid = values[key].trim() !== "" && amounts[key] === null;
              return (
                <div key={key} className={isPayment ? "space-y-1.5 sm:col-span-2" : "space-y-1.5"}>
                  <Label htmlFor={id}>{label} (€)</Label>
                  <Input id={id} inputMode="decimal" value={values[key]} readOnly={locked} maxLength={22} required={!isPayment || paymentRequired}
                    placeholder={isPayment && !paymentRequired ? "Calculé si laissé vide" : "Montant du décompte"}
                    aria-invalid={invalid || undefined}
                    onChange={event => setValues({ ...values, [key]: event.target.value })} />
                  {locked && <p className="text-xs text-muted-foreground">Exclue par la règle Airbnb / Booking.</p>}
                  {isPayment && <p className="text-xs text-muted-foreground">{paymentRequired ? "Saisissez l’encaissement réel pour ce séjour direct ou avec des frais Stripe." : "Facultatif : indiquez le montant réel s’il diffère du montant calculé."}</p>}
                  {invalid && <p className="text-xs text-destructive">Saisissez un montant valide.</p>}
                </div>
              );
            })}
          </div>
          <div className="space-y-1 rounded-md bg-muted p-3 text-sm">
            <p>{entry.metadata.ownerStay ? 'Séjour propriétaire : aucune commission Hello Keys.' : `Taux de commission Hello Keys : ${new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 4 }).format(entry.metadata.commissionRate)}.`}</p>
            {result && <p>{montantVerse === null ? "Montant versé calculé" : "Montant versé saisi"} : <strong>{euro.format(result.montantVerse)}</strong>.</p>}
            {entry.metadata.stripeFee !== null && <p>Frais Stripe transmis : {euro.format(entry.metadata.stripeFee)}, distincts des frais plateforme.</p>}
            <p className="text-muted-foreground">Si vous saisissez un encaissement réel, utilisez celui du décompte, après les frais plateforme et Stripe éventuels, mais avant les retenues Hello Keys.</p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Annuler</Button>
            <Button type="submit" disabled={!result || invalidAmount}>Appliquer les montants</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
