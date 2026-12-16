import type { ProcessedReservation } from '@/contexts/InvoiceGenerationContext';

export type TransferSources = Record<string, { reservations: ProcessedReservation[]; total: number }>;

export function cadenceTransferSource(row: ProcessedReservation) {
  if (!row.cadence || row.cadence.ownerStay || row.cadence.defaultedAmounts?.includes('montantVerse')) return null;
  return row.portail.toLowerCase().includes('airbnb') ? 'airbnb' : 'stripe';
}

export function planCadenceTransfers(
  rows: ProcessedReservation[], selected: Set<number>, enabledSources: string[],
  deductInvoice: boolean, deductionSource: string, totalFacture: number,
) {
  const sources: TransferSources = {};
  selected.forEach(index => {
    const row = rows[index];
    const source = row && cadenceTransferSource(row);
    if (!source || !enabledSources.includes(source)) return;
    const group = sources[source] ??= { reservations: [], total: 0 };
    group.reservations.push(row);
    group.total += Math.round(row.montantVerse * 100);
  });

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
