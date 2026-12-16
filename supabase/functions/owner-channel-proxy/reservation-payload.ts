const reservationId = /^(np_|hist_|direct_).+$/;

export function isReservationId(value: unknown): value is string {
  return typeof value === "string" && value.length <= 512 && reservationId.test(value);
}

function count(value: unknown) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function text(value: unknown) {
  return typeof value === "string" && value.trim() ? value : null;
}

function amount(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  return typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value) ? value : null;
}

function fee(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  return { ...record, amount: amount(record.amount), currency: text(record.currency), source: text(record.source) };
}

function payment(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  return {
    ...record,
    status: text(record.status),
    source: text(record.source),
    paid_amount: amount(record.paid_amount),
    net_amount: amount(record.net_amount),
  };
}

export function normalizeReservationPayload(record: Record<string, unknown>, agencyId: string) {
  return {
    ...record,
    agency_id: agencyId,
    platform: text(record.platform),
    nights: count(record.nights),
    adults: count(record.adults),
    children: count(record.children),
    infants: count(record.infants),
    pets: count(record.pets),
    rent_amount: amount(record.rent_amount),
    cleaning_fee: amount(record.cleaning_fee),
    tourist_tax: amount(record.tourist_tax),
    other_fees: record.other_fees ?? null,
    cadence_stay_amount: amount(record.cadence_stay_amount),
    channel_commission: fee(record.channel_commission),
    channel_payment_fee: fee(record.channel_payment_fee),
    stripe_payment_fee: fee(record.stripe_payment_fee),
    payment: payment(record.payment),
    related_reservation_id: isReservationId(record.related_reservation_id) && record.related_reservation_id !== record.id
      ? record.related_reservation_id : null,
  };
}
