import { addDays, differenceInCalendarDays, format, isValid, parseISO } from "date-fns";
import type { ProcessedReservation } from "@/contexts/InvoiceGenerationContext";
import { selectCadenceStays, type CadenceStay } from "./cadence-stays";
import { getCadenceStatementReservations, type CadenceFee, type CadenceReservationPayload } from "./channel-reservations-api";
import { getChannelAssignments } from "./owner-channel-api";
import { calculateStatementReservation } from "./statement-calculation";
import type { StatementOccupancy } from "./statement-occupancy";

export type CadenceStatementAmounts = {
  prixSejour: number | null;
  fraisMenage: number | null;
  taxeDeSejour: number | null;
  commissionPlateforme: number | null;
  fraisPaiement: number | null;
  montantVerse: number | null;
};

export interface CadenceStatementMetadata {
  id: string;
  property: string;
  propertyId?: string;
  agencyId?: string;
  ownerStay: boolean;
  excludesTax: boolean;
  stripeFee: number | null;
  confirmedStripeNet?: number;
  reportedTotal?: number | null;
  commissionRate: number;
  needsActualReceipt?: boolean;
  calculatedReceipt?: boolean;
  defaultedAmounts?: (keyof CadenceStatementAmounts)[];
}

export interface CadenceStatementEntry {
  metadata: CadenceStatementMetadata;
  arrivee: string;
  depart: string;
  portail: string;
  voyageur: string;
  nuits: number;
  voyageurs: number;
  occupancy?: StatementOccupancy;
  amounts: CadenceStatementAmounts;
}

export function readCadenceStatementAmount(value: unknown): number | null {
  if (typeof value === "string" && /^-?\d+(?:[.,]\d+)?$/.test(value.trim())) {
    value = Number(value.trim().replace(",", "."));
  }
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function eurFee(fee: CadenceFee | null | undefined) {
  return typeof fee?.currency === "string" && fee.currency.toUpperCase() === "EUR"
    ? readCadenceStatementAmount(fee.amount) : null;
}

export function getCadenceStatementPaymentFees(reservation: CadenceReservationPayload) {
  const code = typeof reservation.channel_id === "string" ? reservation.channel_id.toUpperCase() : "";
  const platform = typeof reservation.platform === "string" ? reservation.platform.trim() : "";
  const isAbritel = code === "HOM143" || /^(abritel|vrbo)$/i.test(platform);
  const stripe = reservation.stripe_payment_fee;
  const stripeFee = eurFee(stripe);
  const platformFee = reservation.channel_payment_fee;
  const platformAmount = platformFee?.provisional ? null : eurFee(platformFee);
  // Stripe supplies the Abritel payment fee when Cadence has no usable nonzero platform fee.
  const useStripe = isAbritel && (platformAmount === null || platformAmount === 0) && stripeFee !== null && !stripe?.provisional;
  return { isAbritel, stripeFee, paymentFee: useStripe ? stripeFee : platformAmount, useStripe };
}

function getConfirmedStripeNet(reservation: CadenceReservationPayload) {
  const payment = reservation.payment;
  if (payment?.source?.trim().toLowerCase() !== 'stripe' || !['paid', 'succeeded'].includes(payment?.status?.trim().toLowerCase() ?? '') ||
      (payment.currency != null && (typeof payment.currency !== 'string' || payment.currency.trim().toUpperCase() !== 'EUR'))) return null;
  return readCadenceStatementAmount(payment.net_amount);
}

function isDateOnly(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && isValid(parseISO(value));
}

function readGuestCount(value: unknown): number | null {
  const count = readCadenceStatementAmount(value);
  return count !== null && Number.isSafeInteger(count) && count >= 0 ? count : null;
}

const platformNames: Record<string, string> = { AIR298: "Airbnb", BOO142: "Booking.com", HOM143: "Abritel", DIRECT: "Direct" };

function toEntry(record: CadenceStay, assignment: { property_id: string; agency_id: string; property_name?: string | null }, commissionRate: number): CadenceStatementEntry {
  const id = record.reservation_id;
  const reservation = record.channel_reservations.payload;
  const { check_in: arrivee, check_out: depart, owner_stay: ownerStay } = reservation;
  if (!isDateOnly(arrivee) || !isDateOnly(depart) || arrivee >= depart) throw new Error(`Dates invalides pour ${id}.`);
  if (typeof ownerStay !== "boolean") throw new Error(`Type de séjour (voyageur ou propriétaire) inconnu pour ${id}.`);
  if (typeof reservation.currency !== "string" || reservation.currency.toUpperCase() !== "EUR") throw new Error(`Devise EUR non confirmée pour ${id}.`);

  const code = typeof reservation.channel_id === "string" ? reservation.channel_id.toUpperCase() : "";
  const label = typeof reservation.platform === "string" ? reservation.platform.trim() : "";
  const portail = ownerStay ? "Propriétaire" : (platformNames[code] ?? (label || code || (reservation.source === "direct" ? "Direct" : "Cadence")));
  const excludesTax = !ownerStay && /airbnb|booking/i.test(portail);
  const commission = reservation.channel_commission;
  const { isAbritel, stripeFee, paymentFee } = getCadenceStatementPaymentFees(reservation);
  const occupancy = {
    adults: readGuestCount(reservation.adults),
    children: readGuestCount(reservation.children),
    infants: readGuestCount(reservation.infants),
  };
  const confirmedStripeNet = ownerStay ? null : getConfirmedStripeNet(reservation);
  const needsActualReceipt = !ownerStay && (reservation.source === "direct" || code === "DIRECT" ||
    reservation.payment?.source?.trim().toLowerCase() === 'stripe' || (!isAbritel && stripeFee !== null && stripeFee !== 0));
  return {
    metadata: {
      id, property: assignment.property_name?.trim() || "Logement non nommé", propertyId: assignment.property_id, agencyId: assignment.agency_id,
      ownerStay, excludesTax, commissionRate: ownerStay ? 0 : commissionRate, stripeFee, needsActualReceipt,
      ...(confirmedStripeNet !== null ? { confirmedStripeNet } : {}),
      reportedTotal: readCadenceStatementAmount(reservation.total_amount),
    },
    arrivee, depart, portail,
    voyageur: typeof reservation.guest_name === "string" && reservation.guest_name.trim() ? reservation.guest_name.trim() : (ownerStay ? "Propriétaire" : "Voyageur"),
    nuits: differenceInCalendarDays(parseISO(depart), parseISO(arrivee)),
    occupancy,
    voyageurs: (occupancy.adults ?? 0) + (occupancy.children ?? 0) + (occupancy.infants ?? 0),
    amounts: {
      prixSejour: readCadenceStatementAmount(reservation.rent_amount),
      fraisMenage: readCadenceStatementAmount(reservation.cleaning_fee),
      taxeDeSejour: excludesTax ? 0 : readCadenceStatementAmount(reservation.tourist_tax),
      commissionPlateforme: commission?.provisional ? null : eurFee(commission),
      fraisPaiement: paymentFee,
      montantVerse: confirmedStripeNet,
    },
  };
}

export async function loadCadenceStatementEntries(clientId: string, commissionRate: number, start: Date, end: Date) {
  const { assignments } = await getChannelAssignments(clientId);
  const production = assignments.filter(assignment => assignment.client_profile_id === clientId && assignment.environment === "production");
  if (production.length === 0) throw new Error("Aucun logement Cadence de production n’est attribué à ce client.");
  const firstDeparture = format(start, "yyyy-MM-dd");
  // L’API renvoie les séjours qui chevauchent la plage. Inclure la veille pour les départs du 1er.
  const from = format(addDays(start, -1), "yyyy-MM-dd");
  const to = format(addDays(end, 1), "yyyy-MM-dd");
  const entries = new Map<string, CadenceStatementEntry>();
  const links = new Map<string, string>();

  for (const assignment of production) {
    const property = assignment.property_name || assignment.property_id;
    try {
      const { agency_id, reservations } = await getCadenceStatementReservations(assignment.id, from, to);
      if (!agency_id) continue;
      const records: CadenceStay[] = reservations.map(payload => ({ reservation_id: payload.id, is_active: true, channel_reservations: { payload } }));

      const inPeriod = records.filter(record => {
        const { status, check_out: departure } = record.channel_reservations.payload;
        if (status !== "cancelled" && !isDateOnly(departure)) throw new Error(`Départ inconnu pour ${record.reservation_id}.`);
        return isDateOnly(departure) && departure >= firstDeparture && departure < to;
      });
      const byId = new Map(records.map(record => [record.reservation_id, record.channel_reservations.payload]));
      for (const { reservation_id: id, channel_reservations: { payload: reservation } } of inPeriod) {
        const related = reservation.related_reservation_id;
        if (!related) continue;
        const other = byId.get(related);
        if (other && (other.status !== reservation.status || other.check_out !== reservation.check_out)) {
          throw new Error(`Deux versions liées du séjour ${id} se contredisent (statut ou date de départ).`);
        }
        links.set(id, related);
      }
      for (const record of selectCadenceStays(inPeriod)) {
        const { status } = record.channel_reservations.payload;
        if (status === "cancelled") continue;
        if (status !== "confirmed") throw new Error(`Statut Cadence à vérifier pour ${record.reservation_id}.`);
        if (entries.has(record.reservation_id)) throw new Error(`Réservation ${record.reservation_id} présente sur plusieurs logements.`);
        entries.set(record.reservation_id, toEntry(record, { ...assignment, agency_id }, commissionRate));
      }
    } catch (error) {
      throw new Error(`${property} : ${error instanceof Error ? error.message : "Lecture Cadence impossible."}`);
    }
  }
  for (const [id, related] of links) {
    if (entries.has(id) && entries.has(related)) throw new Error(`Les réservations liées ${id} et ${related} doivent être rapprochées avant émission.`);
  }
  return Array.from(entries.values()).sort((a, b) => a.depart.localeCompare(b.depart) || a.metadata.id.localeCompare(b.metadata.id));
}

export function toProcessedCadenceStatement(entry: CadenceStatementEntry): ProcessedReservation & { cadence: CadenceStatementMetadata } {
  const { metadata, amounts, ...stay } = entry;
  const prixSejour = amounts.prixSejour ?? 0;
  const fraisMenage = amounts.fraisMenage ?? 0;
  const taxeDeSejour = amounts.taxeDeSejour ?? 0;
  const commissionPlateforme = amounts.commissionPlateforme ?? 0;
  const fraisPaiement = amounts.fraisPaiement ?? 0;
  const receiptMissing = amounts.montantVerse === null && !!metadata.needsActualReceipt;
  const defaultedAmounts = (Object.keys(amounts) as (keyof CadenceStatementAmounts)[]).filter(key =>
    amounts[key] === null && (key !== 'montantVerse' || receiptMissing),
  );
  const calculation = calculateStatementReservation({
    prixSejour, fraisMenage, taxeDeSejour, commissionPlateforme, fraisPaiement,
    montantVerse: amounts.montantVerse ?? (receiptMissing ? 0 : undefined),
    commissionRate: metadata.commissionRate,
  });
  return {
    ...stay, ...calculation,
    // Missing cash is not a zero-euro payment and must not create a negative commission.
    ...(receiptMissing ? { revenuGenere: 0, commissionHelloKeys: 0 } : {}),
    cadence: { ...metadata, calculatedReceipt: amounts.montantVerse === null && !receiptMissing, defaultedAmounts },
    prixSejour, fraisMenage, taxeDeSejour,
    originalTotalPaye: calculation.ca, originalCommissionPlateforme: commissionPlateforme, originalFraisPaiement: fraisPaiement,
  };
}

export function restoreCadenceStatementEntry(row: ProcessedReservation & { cadence: CadenceStatementMetadata }): CadenceStatementEntry {
  const { cadence: metadata, portail, arrivee, depart, voyageur, voyageurs, nuits, occupancy } = row;
  const amounts: CadenceStatementAmounts = {
    prixSejour: row.prixSejour, fraisMenage: row.fraisMenage, taxeDeSejour: row.taxeDeSejour,
    commissionPlateforme: row.originalCommissionPlateforme, fraisPaiement: row.originalFraisPaiement,
    montantVerse: metadata.calculatedReceipt ? null : row.montantVerse,
  };
  for (const key of metadata.defaultedAmounts ?? []) amounts[key] = null;
  return { metadata, portail, arrivee, depart, voyageur, voyageurs, nuits, occupancy, amounts };
}
