import { matchesVerifiedReservationScope, statementReservationAgency } from './reservations.ts';

const propertyId = '11111111-1111-4111-8111-111111111111';
const keyAgency = '22222222-2222-4222-8222-222222222222';
const realAgency = '33333333-3333-4333-8333-333333333333';
const row = { property_id: propertyId, agency_id: realAgency };

Deno.test('the owner import requires the assigned property and its verified real agency on every row', () => {
  if (!matchesVerifiedReservationScope(row, propertyId, realAgency, 'production') ||
      matchesVerifiedReservationScope({ ...row, agency_id: keyAgency }, propertyId, realAgency, 'production') ||
      matchesVerifiedReservationScope({ ...row, property_id: null }, propertyId, realAgency, 'production') ||
      matchesVerifiedReservationScope({ ...row, property_id: keyAgency }, propertyId, realAgency, 'production') ||
      matchesVerifiedReservationScope({ ...row, environment: 'test' }, propertyId, realAgency, 'production')) {
    throw new Error('A row did not honor the verified property, agency and environment');
  }
});

Deno.test('the agency used in a statement comes from the matching reservation, not the key', () => {
  const result = statementReservationAgency(row, propertyId, null, new Set([keyAgency, realAgency]));
  if (result !== realAgency) throw new Error('The key agency was mistaken for the reservation agency');
});

Deno.test('rejects a different property, an uncovered agency or an agency change between pages', () => {
  if (statementReservationAgency({ agency_id: realAgency }, propertyId, null, null) !== null ||
      statementReservationAgency(row, '44444444-4444-4444-8444-444444444444', null, null) !== null ||
      statementReservationAgency(row, propertyId, null, new Set([keyAgency])) !== null ||
      statementReservationAgency(row, propertyId, keyAgency, null) !== null) {
    throw new Error('A reservation escaped the statement property or agency scope');
  }
});
