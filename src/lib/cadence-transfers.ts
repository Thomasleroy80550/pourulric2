import type { ProcessedReservation } from '@/contexts/InvoiceGenerationContext';

export type TransferSources = Record<string, { reservations: ProcessedReservation[]; total: number; totalBeforeDeduction?: number }>;

export function cadenceTransferEligibility(row: ProcessedReservation, enabledSources: string[]) {
  if (!row.cadence || row.cadence.ownerStay) return { source: null, blockedBy: 'owner' } as const;
  const source = row.portail.toLowerCase().includes('airbnb') ? 'airbnb' : 'stripe';
  if (row.cadence.defaultedAmounts?.includes('montantVerse') || (source === 'stripe' && row.cadence.calculatedReceipt) || !Number.isFinite(row.montantVerse)) {
    return { source, blockedBy: 'receipt' } as const;
  }
  return { source, blockedBy: enabledSources.includes(source) ? null : 'source' } as const;
}

export function planCadenceTransfers(
  rows: ProcessedReservation[], selected: Set<number>, enabledSources: string[],
  deductInvoice: boolean, deductionSource: string, totalFacture: number,
) {
  const sources: TransferSources = {};
  selected.forEach(index => {
    const row = rows[index];
    if (!row) return;
    const { source, blockedBy } = cadenceTransferEligibility(row, enabledSources);
    if (!source || blockedBy) return;
    const group = sources[source] ??= { reservations: [], total: 0 };
    group.reservations.push(row);
    group.total += Math.round(row.montantVerse * 100);
  });
  for (const group of Object.values(sources)) group.totalBeforeDeduction = group.total / 100;

  let deductionError = '';
  if (deductInvoice) {
    const invoiceCents = Math.round(totalFacture * 100);
    const group = deductionSource === 'stripe' || deductionSource === 'airbnb' ? sources[deductionSource] : undefined;
    if (!group) deductionError = 'Choisissez une source de déduction avec au moins un séjour sélectionné.';
    else if (invoiceCents < 0) deductionError = 'Une facture négative ne peut pas être déduite des loyers.';
    else if (group.total < invoiceCents) deductionError = 'Le montant de cette source ne suffit pas pour déduire la facture TTC.';
    else group.total -= invoiceCents;
  }

  for (const group of Object.values(sources)) group.total /= 100;
  return { sources, deductionError };
}
