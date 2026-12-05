export function reservationReference(booking: { id: string; ota_id?: string }): string {
  const reference = booking.ota_id?.trim();
  if (reference && !reference.startsWith("channel:") && !/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(reference)) return reference;
  const channelId = booking.id.match(/(?:^|:)(?:np_|hist_|direct_)([^:]+)$/)?.[1];
  if (channelId) return `RÉSA-${channelId.slice(0, 8).toUpperCase()}`;
  return booking.id.startsWith("channel:") ? "Référence non communiquée" : booking.id;
}

export function reservationStatusLabel(status: string): string {
  switch (status?.toUpperCase()) {
    case 'CONFIRMED': return 'Confirmée';
    case 'PENDING': return 'En attente';
    case 'CANC':
    case 'CANCELLED': return 'Annulée';
    case 'PROPRI': return 'Propriétaire';
    case 'PROP0': return 'Propriétaire · sans ménage';
    case 'UNKNOWN':
    case undefined:
    case '': return 'Non renseigné';
    default: return status;
  }
}

export function reservationChannelLabel(channel?: string): string {
  const name = channel?.trim() || 'UNKNOWN';
  switch (name.toUpperCase()) {
    case 'AIRBNB': return 'Airbnb';
    case 'BOOKING': return 'Booking.com';
    case 'ABRITEL':
    case 'VRBO': return 'Abritel';
    case 'DIRECT': return 'En direct';
    case 'HELLOKEYS': return 'Hello Keys';
    case 'OWNER': return 'Propriétaire';
    case 'UNKNOWN': return 'Non renseigné';
    default: return name;
  }
}
